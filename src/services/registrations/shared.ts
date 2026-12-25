import "server-only";
import { after } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import type { NotificationType, RegistrationKind, RegistrationStatus } from "@/generated/prisma/enums";
import { AppError } from "@/lib/actions";
import { hasPermission, type CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { notifyUser } from "@/lib/notifications/notify";
import { enforceRateLimit } from "@/lib/rate-limit";
import { registrationWindow } from "@/lib/registration-window";
import { buildReference } from "@/lib/registrations/reference";
import { ACTIVE_STATUSES } from "@/lib/registrations/workflow";
import type { CurrentEdition } from "@/lib/tournament";

export type DbClient = Prisma.TransactionClient;

/** Registration rules with the schema defaults filled in when settings have not been saved yet. */
export interface RegistrationRules {
  maxTeamsPerCategory: number | null;
  minPlayersPerTeam: number;
  maxPlayersPerTeam: number;
  maxOfficialsPerTeam: number;
  minPlayerAge: number | null;
  maxPlayerAge: number | null;
  requireTeamConfirmation: boolean;
  requireIdDocument: boolean;
  requireIdNumber: boolean;
}

export function registrationRules(edition: CurrentEdition): RegistrationRules {
  const settings = edition.settings;
  return {
    maxTeamsPerCategory: settings?.maxTeamsPerCategory ?? null,
    minPlayersPerTeam: settings?.minPlayersPerTeam ?? 7,
    maxPlayersPerTeam: settings?.maxPlayersPerTeam ?? 16,
    maxOfficialsPerTeam: settings?.maxOfficialsPerTeam ?? 5,
    minPlayerAge: settings?.minPlayerAge ?? null,
    maxPlayerAge: settings?.maxPlayerAge ?? null,
    requireTeamConfirmation: settings?.requireTeamConfirmation ?? true,
    requireIdDocument: settings?.requireIdDocument ?? false,
    requireIdNumber: settings?.requireIdNumber ?? false,
  };
}

export function isWindowOpen(edition: CurrentEdition, now = new Date()): boolean {
  return registrationWindow(edition.registrationOpensAt, edition.registrationClosesAt, now) === "OPEN";
}

/**
 * New applications are accepted only while the registration window is open. Staff
 * who may edit registrations can still enter late or corrected applications.
 */
export function assertCanSubmit(user: CurrentUser, edition: CurrentEdition, kind: RegistrationKind): void {
  if (isWindowOpen(edition)) return;
  const staffPermission = kind === "TEAM" ? "teams.edit" : "participants.edit";
  if (hasPermission(user, staffPermission)) return;
  throw new AppError("Registration is not open at the moment, so new applications cannot be submitted.", "FORBIDDEN");
}

/** Bounds how many applications one account can submit, to stop scripted flooding. */
export async function enforceSubmissionLimit(user: CurrentUser): Promise<void> {
  const limit = hasPermission(user, "participants.edit", "teams.edit") ? 300 : 40;
  await enforceRateLimit(`registration:submit:${user.id}`, limit, 60 * 60);
}

export const ACTIVE_STATUS_FILTER = { in: [...ACTIVE_STATUSES] } satisfies Prisma.EnumRegistrationStatusFilter;

function isUniqueViolation(error: unknown, field: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  const target = (error.meta as { target?: unknown } | undefined)?.target;
  const fields = Array.isArray(target) ? target.map(String) : typeof target === "string" ? [target] : [];
  // Some drivers omit the target; a reference clash is then indistinguishable, so retry anyway.
  return fields.length === 0 || fields.some((name) => name.includes(field));
}

function isSerializationFailure(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

const MAX_ATTEMPTS = 4;

/**
 * Runs a submission transaction at SERIALIZABLE isolation so roster limits and jersey
 * numbers cannot be over-allocated by concurrent submissions. Retries on write
 * conflicts and on the (very rare) registration reference collision.
 */
export async function runSubmission<T>(body: (tx: DbClient) => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await db.$transaction(body, { isolationLevel: "Serializable", timeout: 20_000, maxWait: 10_000 });
    } catch (error) {
      lastError = error;
      if (isSerializationFailure(error) || isUniqueViolation(error, "reference")) continue;
      throw error;
    }
  }
  throw lastError;
}

export function newReference(edition: CurrentEdition, kind: RegistrationKind): string {
  return buildReference(edition.tournament.abbreviation, edition.year, kind);
}

export interface ApplicantNotice {
  userIds: (string | null | undefined)[];
  type: NotificationType;
  title: string;
  body: string;
  link: string;
}

/** Notifies the people concerned after the response is sent; failures are logged, never shown to the actor. */
export function scheduleNotices(notices: ApplicantNotice[]): void {
  if (notices.length === 0) return;
  after(async () => {
    for (const notice of notices) {
      const recipients = [...new Set(notice.userIds.filter((id): id is string => Boolean(id)))];
      for (const userId of recipients) {
        try {
          await notifyUser({ userId, type: notice.type, title: notice.title, body: notice.body, link: notice.link, email: true });
        } catch (error) {
          console.error("[registrations] notification failed", error instanceof Error ? error.message : error);
        }
      }
    }
  });
}

export const STATUS_WORD: Partial<Record<RegistrationStatus, string>> = {
  PENDING_TEAM_CONFIRMATION: "is waiting for the team manager to confirm",
  PENDING_ADMIN_REVIEW: "is with the registration committee for review",
};
