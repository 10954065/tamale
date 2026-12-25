import "server-only";
import { randomBytes } from "node:crypto";
import { AppError, fieldError } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import type { CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { discardUploads, prepareUpload, saveUpload } from "@/lib/files/upload";
import { slugify } from "@/lib/format";
import type { TeamRegistrationInput } from "@/lib/registrations/schemas";
import { canResubmit } from "@/lib/registrations/workflow";
import { requireCurrentEdition, type CurrentEdition } from "@/lib/tournament";
import {
  ACTIVE_STATUS_FILTER,
  assertCanSubmit,
  enforceSubmissionLimit,
  newReference,
  registrationRules,
  runSubmission,
  scheduleNotices,
  type DbClient,
} from "@/services/registrations/shared";

export interface TeamSubmission {
  input: TeamRegistrationInput;
  logo: File | null;
  affiliationLetter: File | null;
  ipHash: string | null;
}

export interface SubmissionResult {
  registrationId: string;
  reference: string;
}

interface StoredFiles {
  logoId: string | null;
  letterId: string | null;
}

async function storeTeamFiles(user: CurrentUser, submission: TeamSubmission, stored: string[]): Promise<StoredFiles> {
  // Validate both files before storing either, so a bad second file stores nothing.
  const logo = submission.logo ? await prepareUpload(submission.logo, "LOGO", "logo") : null;
  const letter = submission.affiliationLetter
    ? await prepareUpload(submission.affiliationLetter, "DOCUMENT", "affiliationLetter")
    : null;
  const logoId = logo ? await saveUpload(logo, { purpose: "TEAM_LOGO", visibility: "PUBLIC", uploadedById: user.id }) : null;
  if (logoId) stored.push(logoId);
  const letterId = letter
    ? await saveUpload(letter, { purpose: "REGISTRATION_DOCUMENT", visibility: "PRIVATE", uploadedById: user.id })
    : null;
  if (letterId) stored.push(letterId);
  return { logoId, letterId };
}

async function assertNameAvailable(tx: DbClient, editionId: string, categoryId: string, name: string, exceptTeamId?: string) {
  const clash = await tx.team.findFirst({
    where: { editionId, categoryId, name: { equals: name, mode: "insensitive" }, id: exceptTeamId ? { not: exceptTeamId } : undefined },
    select: { id: true },
  });
  if (clash) throw fieldError("name", "A team with this name is already registered in this category. Contact the organisers if it is yours.");
}

async function uniqueSlug(tx: DbClient, editionId: string, name: string, categoryCode: string): Promise<string> {
  const base = slugify(`${name} ${categoryCode}`) || "team";
  const taken = await tx.team.findFirst({ where: { editionId, slug: base }, select: { id: true } });
  return taken ? `${base.slice(0, 70)}-${randomBytes(3).toString("hex")}` : base;
}

async function assertCategoryCapacity(tx: DbClient, edition: CurrentEdition, category: { id: string; name: string; maxTeams: number | null }) {
  const limit = category.maxTeams ?? registrationRules(edition).maxTeamsPerCategory;
  if (limit === null) return;
  const entered = await tx.registration.count({
    where: { editionId: edition.id, kind: "TEAM", status: ACTIVE_STATUS_FILTER, team: { categoryId: category.id, deletedAt: null } },
  });
  if (entered >= limit) throw fieldError("categoryId", `${category.name} already has the maximum of ${limit} teams entered.`);
}

function teamData(input: TeamRegistrationInput) {
  return {
    name: input.name,
    shortName: input.shortName,
    district: input.district,
    region: input.region,
    institution: input.institution,
    address: input.address,
    managerName: input.managerName,
    managerPhone: input.managerPhone,
    managerEmail: input.managerEmail,
    altContactName: input.altContactName,
    altContactPhone: input.altContactPhone,
  };
}

/** Registers a new team. The submitter becomes its primary manager. */
export async function submitTeamRegistration(user: CurrentUser, submission: TeamSubmission): Promise<SubmissionResult> {
  const edition = await requireCurrentEdition();
  assertCanSubmit(user, edition, "TEAM");
  await enforceSubmissionLimit(user);
  const { input } = submission;

  const category = await db.competitionCategory.findFirst({
    where: { id: input.categoryId, editionId: edition.id, isActive: true },
    select: { id: true, name: true, code: true, maxTeams: true },
  });
  if (!category) throw fieldError("categoryId", "Choose a category from the list.");

  const stored: string[] = [];
  try {
    const files = await storeTeamFiles(user, submission, stored);
    const now = new Date();
    const result = await runSubmission(async (tx) => {
      await assertCategoryCapacity(tx, edition, category);
      await assertNameAvailable(tx, edition.id, category.id, input.name);
      const team = await tx.team.create({
        data: {
          ...teamData(input),
          editionId: edition.id,
          categoryId: category.id,
          slug: await uniqueSlug(tx, edition.id, input.name, category.code),
          logoFileId: files.logoId,
          createdById: user.id,
        },
        select: { id: true },
      });
      const registration = await tx.registration.create({
        data: {
          editionId: edition.id,
          reference: newReference(edition, "TEAM"),
          kind: "TEAM",
          status: "PENDING_ADMIN_REVIEW",
          teamId: team.id,
          submittedById: user.id,
          submittedAt: now,
        },
        select: { id: true, reference: true },
      });
      await tx.teamManager.create({ data: { teamId: team.id, userId: user.id, isPrimary: true } });
      if (files.letterId) {
        await tx.registrationDocument.create({
          data: { registrationId: registration.id, type: "AFFILIATION_LETTER", fileId: files.letterId },
        });
      }
      await tx.registrationApproval.create({
        data: { registrationId: registration.id, action: "SUBMITTED", toStatus: "PENDING_ADMIN_REVIEW", actorId: user.id },
      });
      await writeAudit(
        {
          actorId: user.id,
          action: "registration.submitted",
          entityType: "Registration",
          entityId: registration.id,
          summary: `Team registration ${registration.reference} submitted for ${input.name} (${category.name})`,
          after: { kind: "TEAM", status: "PENDING_ADMIN_REVIEW", teamId: team.id },
          ipHash: submission.ipHash,
        },
        tx,
      );
      return { registrationId: registration.id, reference: registration.reference };
    });

    scheduleNotices([
      {
        userIds: [user.id],
        type: "REGISTRATION_SUBMITTED",
        title: `Team registration received: ${input.name}`,
        body: `Your reference is ${result.reference}. The registration committee will review the team and let you know the outcome. Once it is approved you can add players and officials.`,
        link: "/portal/registrations",
      },
    ]);
    return result;
  } catch (error) {
    await discardUploads(stored);
    throw error;
  }
}

/** Saves corrections to a team registration and sends it back for review. */
export async function resubmitTeamRegistration(
  user: CurrentUser,
  registrationId: string,
  submission: TeamSubmission,
): Promise<SubmissionResult> {
  const edition = await requireCurrentEdition();
  const registration = await db.registration.findFirst({
    where: { id: registrationId, editionId: edition.id, kind: "TEAM" },
    select: { id: true, reference: true, status: true, submittedById: true, team: { select: { id: true, categoryId: true, logoFileId: true } } },
  });
  const team = registration?.team;
  if (!registration || !team) throw new AppError("This registration could not be found.", "NOT_FOUND");
  if (registration.submittedById !== user.id && !user.managedTeamIds.includes(team.id)) {
    throw new AppError("You can only correct registrations you submitted or manage.", "FORBIDDEN");
  }
  if (!canResubmit(registration.status)) throw new AppError("This registration is not waiting for corrections.", "CONFLICT");
  if (submission.input.categoryId !== team.categoryId) {
    throw fieldError("categoryId", "The category cannot be changed. Contact the organisers if it is wrong.");
  }
  await enforceSubmissionLimit(user);

  const stored: string[] = [];
  try {
    const files = await storeTeamFiles(user, submission, stored);
    await runSubmission(async (tx) => {
      await assertNameAvailable(tx, edition.id, team.categoryId, submission.input.name, team.id);
      await tx.team.update({
        where: { id: team.id },
        data: { ...teamData(submission.input), logoFileId: files.logoId ?? team.logoFileId },
      });
      const moved = await tx.registration.updateMany({
        where: { id: registration.id, status: "REQUIRES_CORRECTION" },
        data: { status: "PENDING_ADMIN_REVIEW", submittedAt: new Date() },
      });
      if (moved.count === 0) throw new AppError("This registration has changed. Reload the page and try again.", "CONFLICT");
      if (files.letterId) {
        await tx.registrationDocument.create({
          data: { registrationId: registration.id, type: "AFFILIATION_LETTER", fileId: files.letterId },
        });
      }
      await tx.registrationApproval.create({
        data: {
          registrationId: registration.id,
          action: "RESUBMITTED",
          fromStatus: "REQUIRES_CORRECTION",
          toStatus: "PENDING_ADMIN_REVIEW",
          actorId: user.id,
        },
      });
      await writeAudit(
        {
          actorId: user.id,
          action: "registration.resubmitted",
          entityType: "Registration",
          entityId: registration.id,
          summary: `Team registration ${registration.reference} corrected and resubmitted`,
          after: { status: "PENDING_ADMIN_REVIEW", teamId: team.id },
          ipHash: submission.ipHash,
        },
        tx,
      );
    });
    if (files.logoId && team.logoFileId) await discardUploads([team.logoFileId]);
    scheduleNotices([
      {
        userIds: [user.id],
        type: "REGISTRATION_SUBMITTED",
        title: `Corrections received: ${submission.input.name}`,
        body: `Thank you. Registration ${registration.reference} is back with the registration committee for review.`,
        link: "/portal/registrations",
      },
    ]);
    return { registrationId: registration.id, reference: registration.reference };
  } catch (error) {
    await discardUploads(stored);
    throw error;
  }
}
