import "server-only";
import type { CategoryGender, RegistrationKind } from "@/generated/prisma/enums";
import { getCurrentUser, hasPermission, type CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDateLong } from "@/lib/format";
import { registrationWindow, registrationWindowMessage, type RegistrationWindow } from "@/lib/registration-window";
import { getCurrentEdition, type CurrentEdition } from "@/lib/tournament";
import { ACTIVE_STATUS_FILTER, registrationRules, type RegistrationRules } from "@/services/registrations/shared";

export interface CategoryOption {
  id: string;
  name: string;
  gender: CategoryGender;
  /** No more teams can be entered. */
  full: boolean;
}

export interface TeamOption {
  id: string;
  name: string;
  categoryName: string;
  categoryGender: CategoryGender;
}

export interface WindowInfo {
  state: RegistrationWindow;
  message: string;
}

export function windowInfo(edition: CurrentEdition, now = new Date()): WindowInfo {
  const state = registrationWindow(edition.registrationOpensAt, edition.registrationClosesAt, now);
  return {
    state,
    message: registrationWindowMessage(state, edition.registrationOpensAt, edition.registrationClosesAt, formatDateLong),
  };
}

/** Active categories with whether each still accepts teams. */
export async function listCategoryOptions(edition: CurrentEdition): Promise<CategoryOption[]> {
  const rules: RegistrationRules = registrationRules(edition);
  const categories = await db.competitionCategory.findMany({
    where: { editionId: edition.id, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      gender: true,
      maxTeams: true,
      teams: { where: { deletedAt: null, registration: { status: ACTIVE_STATUS_FILTER } }, select: { id: true } },
    },
  });
  return categories.map((category) => {
    const limit = category.maxTeams ?? rules.maxTeamsPerCategory;
    return { id: category.id, name: category.name, gender: category.gender, full: limit !== null && category.teams.length >= limit };
  });
}

/** Approved teams that players, coaches and bench officials can apply to join. */
export async function listApprovedTeamOptions(edition: CurrentEdition): Promise<TeamOption[]> {
  const teams = await db.team.findMany({
    where: { editionId: edition.id, deletedAt: null, registration: { status: "APPROVED" } },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    select: { id: true, name: true, category: { select: { name: true, gender: true } } },
  });
  return teams.map((team) => ({ id: team.id, name: team.name, categoryName: team.category.name, categoryGender: team.category.gender }));
}

export type FormGate =
  | { state: "NO_EDITION" }
  | { state: "SIGNED_OUT" }
  | { state: "PASSWORD_CHANGE" }
  | { state: "CLOSED"; window: WindowInfo }
  | { state: "READY"; user: CurrentUser; edition: CurrentEdition; window: WindowInfo };

/**
 * Whether the signed-in visitor can use a registration form now. Staff who may enter
 * late applications pass even when the window is closed (the services apply the same rule).
 */
export async function resolveFormGate(kind: RegistrationKind): Promise<FormGate> {
  const [user, edition] = await Promise.all([getCurrentUser(), getCurrentEdition()]);
  if (!edition) return { state: "NO_EDITION" };
  const window = windowInfo(edition);
  if (!user) return window.state === "OPEN" ? { state: "SIGNED_OUT" } : { state: "CLOSED", window };
  if (user.mustChangePassword) return { state: "PASSWORD_CHANGE" };
  const staffBypass = hasPermission(user, kind === "TEAM" ? "teams.edit" : "participants.edit");
  if (window.state !== "OPEN" && !staffBypass) return { state: "CLOSED", window };
  return { state: "READY", user, edition, window };
}
