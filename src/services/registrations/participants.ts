import "server-only";
import type { DocumentType, RegistrationStatus } from "@/generated/prisma/enums";
import { AppError, fieldError } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { hasPermission, type CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { discardUploads, prepareUpload, saveUpload, type PreparedUpload } from "@/lib/files/upload";
import { fullName } from "@/lib/format";
import { normalizePersonName } from "@/lib/registrations/duplicates";
import { officialDetails } from "@/lib/registrations/schemas";
import { canResubmit, confirmedOnSubmission, submissionStatus } from "@/lib/registrations/workflow";
import { REGISTRATION_KIND_LABEL } from "@/lib/status-labels";
import { requireCurrentEdition } from "@/lib/tournament";
import { flagPossibleDuplicates } from "@/services/registrations/duplicates";
import {
  assertNoOtherSelfRegistration,
  assertPlayerEligible,
  assertRosterPlace,
  participantShape,
  resolveApprovedTeam,
  type ParticipantInput,
  type ParticipantShape,
  type TeamForRegistration,
} from "@/services/registrations/participant-rules";
import {
  STATUS_WORD,
  assertCanSubmit,
  enforceSubmissionLimit,
  newReference,
  registrationRules,
  runSubmission,
  scheduleNotices,
  type ApplicantNotice,
  type DbClient,
  type RegistrationRules,
} from "@/services/registrations/shared";
import type { SubmissionResult } from "@/services/registrations/teams";

export interface ParticipantSubmission {
  input: ParticipantInput;
  /** The submitter is registering themselves (always true unless they manage the team or are staff). */
  forSelf: boolean;
  photo: File | null;
  idDocument: File | null;
  supportingDocument: File | null;
  ipHash: string | null;
}

interface PreparedFiles {
  photo: PreparedUpload | null;
  idDocument: PreparedUpload | null;
  supportingDocument: PreparedUpload | null;
}

interface StoredFiles {
  photoId: string | null;
  documents: { type: DocumentType; fileId: string }[];
}

/** Validates every file before any is stored, so one bad file stores nothing. */
async function prepareFiles(submission: ParticipantSubmission, shape: ParticipantShape): Promise<PreparedFiles> {
  return {
    photo: submission.photo ? await prepareUpload(submission.photo, "PHOTO", "photo") : null,
    idDocument: submission.idDocument ? await prepareUpload(submission.idDocument, "DOCUMENT", "idDocument") : null,
    supportingDocument:
      submission.supportingDocument && shape.supportingDocumentType
        ? await prepareUpload(submission.supportingDocument, "DOCUMENT", "supportingDocument")
        : null,
  };
}

async function storeFiles(
  user: CurrentUser,
  files: PreparedFiles,
  submission: ParticipantSubmission,
  shape: ParticipantShape,
  stored: string[],
): Promise<StoredFiles> {
  const save = async (upload: PreparedUpload, purpose: "PARTICIPANT_PHOTO" | "REGISTRATION_DOCUMENT") => {
    const id = await saveUpload(upload, { purpose, visibility: "PRIVATE", uploadedById: user.id });
    stored.push(id);
    return id;
  };
  const documents: StoredFiles["documents"] = [];
  const photoId = files.photo ? await save(files.photo, "PARTICIPANT_PHOTO") : null;
  if (files.idDocument) {
    const type: DocumentType = submission.input.data.idType === "BIRTH_CERTIFICATE" ? "BIRTH_CERTIFICATE" : "ID_DOCUMENT";
    documents.push({ type, fileId: await save(files.idDocument, "REGISTRATION_DOCUMENT") });
  }
  if (files.supportingDocument && shape.supportingDocumentType) {
    documents.push({ type: shape.supportingDocumentType, fileId: await save(files.supportingDocument, "REGISTRATION_DOCUMENT") });
  }
  return { photoId, documents };
}

function participantFields(input: ParticipantInput, shape: ParticipantShape, now: Date) {
  const data = input.data;
  const staffDetails = input.kind === "PLAYER" ? null : input.data;
  return {
    type: shape.type,
    officialRole: shape.officialRole,
    firstName: data.firstName,
    lastName: data.lastName,
    otherNames: data.otherNames,
    normalizedName: normalizePersonName(data.firstName, data.otherNames, data.lastName),
    dateOfBirth: data.dateOfBirth,
    gender: data.gender,
    nationality: data.nationality,
    region: data.region,
    district: data.district,
    phone: data.phone,
    email: data.email,
    teamId: shape.teamId,
    organisation: input.kind === "OFFICIAL" ? input.data.organisation : null,
    idType: data.idType,
    idNumber: data.idNumber,
    qualifications: staffDetails?.qualifications ?? null,
    licenceNumber: staffDetails?.licenceNumber ?? null,
    regulationsAcceptedAt: now,
    accuracyConfirmedAt: now,
    privacyConsentAt: now,
    mediaConsent: data.mediaConsent,
  };
}

/** Creates or updates the player, coach or official details and the emergency contact. */
async function writeRoleDetails(tx: DbClient, participantId: string, input: ParticipantInput): Promise<void> {
  if (input.kind === "PLAYER") {
    const player = { jerseyNumber: input.data.jerseyNumber, position: input.data.position, heightCm: input.data.heightCm };
    await tx.player.upsert({ where: { participantId }, create: { participantId, ...player }, update: player });
  } else if (input.kind === "COACH") {
    const coach = { role: input.data.coachRole, coachingLevel: input.data.coachingLevel };
    await tx.coach.upsert({ where: { participantId }, create: { participantId, ...coach }, update: coach });
  } else {
    const official = { role: input.data.officialRole, details: officialDetails(input.data) };
    await tx.official.upsert({ where: { participantId }, create: { participantId, ...official }, update: official });
  }

  const { emergencyName, emergencyRelationship, emergencyPhone } = input.data;
  if (emergencyName && emergencyRelationship && emergencyPhone) {
    const contact = { name: emergencyName, relationship: emergencyRelationship, phone: emergencyPhone };
    await tx.emergencyContact.upsert({ where: { participantId }, create: { participantId, ...contact }, update: contact });
  } else {
    await tx.emergencyContact.deleteMany({ where: { participantId } });
  }
}

/** Identification requirements configured for players in Settings. */
function assertIdentityRules(submission: ParticipantSubmission, rules: RegistrationRules, hasUsableIdDocument: boolean): void {
  if (submission.input.kind !== "PLAYER") return;
  if (rules.requireIdNumber && !submission.input.data.idNumber) throw fieldError("idNumber", "Enter the identification number.");
  if (rules.requireIdDocument && !submission.idDocument && !hasUsableIdDocument) {
    throw fieldError("idDocument", "Upload a copy of the identification document.");
  }
}

function submissionNotices(
  user: CurrentUser,
  personName: string,
  shape: ParticipantShape,
  team: TeamForRegistration | null,
  reference: string,
  status: RegistrationStatus,
  resubmitted: boolean,
): ApplicantNotice[] {
  const label = REGISTRATION_KIND_LABEL[shape.kind].toLowerCase();
  const notices: ApplicantNotice[] = [
    {
      userIds: [user.id],
      type: "REGISTRATION_SUBMITTED",
      title: resubmitted ? `Corrections received: ${personName}` : `Registration received: ${personName}`,
      body: `Reference ${reference}. The ${label} registration ${STATUS_WORD[status] ?? "has been received"}. You will be notified of the outcome.`,
      link: "/portal/registrations",
    },
  ];
  if (status === "PENDING_TEAM_CONFIRMATION" && team) {
    notices.push({
      userIds: team.managerIds,
      type: "TEAM_CONFIRMATION_REQUIRED",
      title: `Confirm a new ${label} for ${team.name}`,
      body: `${personName} has applied to join ${team.name} as a ${label}. Confirm or decline the application in your roster.`,
      link: `/portal/roster?team=${team.id}`,
    });
  }
  return notices;
}

/** Registers a player, coach or official. Returns the new registration's reference. */
export async function submitParticipantRegistration(user: CurrentUser, submission: ParticipantSubmission): Promise<SubmissionResult> {
  const edition = await requireCurrentEdition();
  const { input } = submission;
  assertCanSubmit(user, edition, input.kind);
  await enforceSubmissionLimit(user);
  const rules = registrationRules(edition);
  const shape = participantShape(input);

  const team = shape.teamId ? await resolveApprovedTeam(edition.id, shape.teamId) : null;
  const isStaff = hasPermission(user, "participants.edit");
  const managesTeam = Boolean(team && user.managedTeamIds.includes(team.id));
  const forSelf = submission.forSelf || !(managesTeam || isStaff);
  if (forSelf) await assertNoOtherSelfRegistration(db, edition.id, user.id);
  if (input.kind === "PLAYER" && team) assertPlayerEligible(input.data, team, rules, edition.startDate);
  assertIdentityRules(submission, rules, false);
  if (!submission.photo) throw fieldError("photo", "Upload a passport-style photo. It is printed on the accreditation badge.");

  const workflow = {
    kind: shape.kind,
    hasTeam: Boolean(team),
    requireTeamConfirmation: rules.requireTeamConfirmation,
    submitterManagesTeam: managesTeam || isStaff,
  };
  const status = submissionStatus(workflow);
  const teamConfirmed = confirmedOnSubmission(workflow);
  const personName = fullName(input.data);

  const prepared = await prepareFiles(submission, shape);
  const stored: string[] = [];
  try {
    const files = await storeFiles(user, prepared, submission, shape, stored);
    const now = new Date();
    const result = await runSubmission(async (tx) => {
      if (forSelf) await assertNoOtherSelfRegistration(tx, edition.id, user.id);
      if (team) await assertRosterPlace(tx, input, shape, team, rules);
      const participant = await tx.participant.create({
        data: {
          ...participantFields(input, shape, now),
          editionId: edition.id,
          photoFileId: files.photoId,
          userId: forSelf ? user.id : null,
        },
        select: { id: true },
      });
      await writeRoleDetails(tx, participant.id, input);
      const registration = await tx.registration.create({
        data: {
          editionId: edition.id,
          reference: newReference(edition, shape.kind),
          kind: shape.kind,
          status,
          participantId: participant.id,
          affiliatedTeamId: team?.id ?? null,
          submittedById: user.id,
          submittedAt: now,
          teamConfirmedAt: teamConfirmed ? now : null,
        },
        select: { id: true, reference: true },
      });
      if (files.documents.length > 0) {
        await tx.registrationDocument.createMany({
          data: files.documents.map((document) => ({ registrationId: registration.id, ...document })),
        });
      }
      await tx.registrationApproval.create({
        data: { registrationId: registration.id, action: "SUBMITTED", toStatus: status, actorId: user.id },
      });
      if (teamConfirmed) {
        await tx.registrationApproval.create({
          data: { registrationId: registration.id, action: "TEAM_CONFIRMED", toStatus: status, actorId: user.id },
        });
      }
      const flags = await flagPossibleDuplicates(tx, participant.id);
      await writeAudit(
        {
          actorId: user.id,
          action: "registration.submitted",
          entityType: "Registration",
          entityId: registration.id,
          summary: `${REGISTRATION_KIND_LABEL[shape.kind]} registration ${registration.reference} submitted for ${personName}${team ? ` (${team.name})` : ""}`,
          after: { kind: shape.kind, status, participantId: participant.id, teamId: team?.id ?? null, duplicateFlags: flags },
          ipHash: submission.ipHash,
        },
        tx,
      );
      return { registrationId: registration.id, reference: registration.reference };
    });
    scheduleNotices(submissionNotices(user, personName, shape, team, result.reference, status, false));
    return result;
  } catch (error) {
    await discardUploads(stored);
    throw error;
  }
}

/** Saves corrections to a participant registration and sends it back for review. */
export async function resubmitParticipantRegistration(
  user: CurrentUser,
  registrationId: string,
  submission: ParticipantSubmission,
): Promise<SubmissionResult> {
  const edition = await requireCurrentEdition();
  const { input } = submission;
  const registration = await db.registration.findFirst({
    where: { id: registrationId, editionId: edition.id, kind: input.kind },
    select: {
      id: true,
      reference: true,
      status: true,
      submittedById: true,
      teamConfirmedAt: true,
      affiliatedTeamId: true,
      documents: { where: { type: { in: ["ID_DOCUMENT", "BIRTH_CERTIFICATE"] }, status: { not: "REJECTED" } }, select: { id: true } },
      participant: { select: { id: true, userId: true, teamId: true, photoFileId: true, deletedAt: true } },
    },
  });
  const participant = registration?.participant;
  if (!registration || !participant || participant.deletedAt) throw new AppError("This registration could not be found.", "NOT_FOUND");
  // Corrections show the identification and emergency details, so only the person who
  // entered them or the participant themselves may make them (not other team managers).
  const owns = registration.submittedById === user.id || participant.userId === user.id;
  if (!owns) throw new AppError("You can only correct registrations you submitted or that are your own.", "FORBIDDEN");
  if (!canResubmit(registration.status)) throw new AppError("This registration is not waiting for corrections.", "CONFLICT");

  const shape = participantShape(input);
  if (shape.teamId !== participant.teamId) {
    throw fieldError("teamId", "The team cannot be changed when correcting an application. Contact the organisers to move teams.");
  }
  await enforceSubmissionLimit(user);
  const rules = registrationRules(edition);
  const team = shape.teamId ? await resolveApprovedTeam(edition.id, shape.teamId) : null;
  if (input.kind === "PLAYER" && team) assertPlayerEligible(input.data, team, rules, edition.startDate);
  assertIdentityRules(submission, rules, registration.documents.length > 0);

  // A team that already confirmed the person is not asked again after a correction.
  const status: RegistrationStatus = registration.teamConfirmedAt
    ? "PENDING_ADMIN_REVIEW"
    : submissionStatus({
        kind: shape.kind,
        hasTeam: Boolean(team),
        requireTeamConfirmation: rules.requireTeamConfirmation,
        submitterManagesTeam: Boolean(team && user.managedTeamIds.includes(team.id)) || hasPermission(user, "participants.edit"),
      });
  const personName = fullName(input.data);

  const prepared = await prepareFiles(submission, shape);
  const stored: string[] = [];
  try {
    const files = await storeFiles(user, prepared, submission, shape, stored);
    const now = new Date();
    await runSubmission(async (tx) => {
      if (team) await assertRosterPlace(tx, input, shape, team, rules, participant.id);
      await tx.participant.update({
        where: { id: participant.id },
        data: { ...participantFields(input, shape, now), photoFileId: files.photoId ?? participant.photoFileId },
      });
      await writeRoleDetails(tx, participant.id, input);
      const moved = await tx.registration.updateMany({
        where: { id: registration.id, status: "REQUIRES_CORRECTION" },
        data: {
          status,
          submittedAt: now,
          teamConfirmedAt: status === "PENDING_ADMIN_REVIEW" ? (registration.teamConfirmedAt ?? now) : null,
        },
      });
      if (moved.count === 0) throw new AppError("This registration has changed. Reload the page and try again.", "CONFLICT");
      if (files.documents.length > 0) {
        await tx.registrationDocument.createMany({
          data: files.documents.map((document) => ({ registrationId: registration.id, ...document })),
        });
      }
      await tx.registrationApproval.create({
        data: { registrationId: registration.id, action: "RESUBMITTED", fromStatus: "REQUIRES_CORRECTION", toStatus: status, actorId: user.id },
      });
      const flags = await flagPossibleDuplicates(tx, participant.id);
      await writeAudit(
        {
          actorId: user.id,
          action: "registration.resubmitted",
          entityType: "Registration",
          entityId: registration.id,
          summary: `${REGISTRATION_KIND_LABEL[shape.kind]} registration ${registration.reference} corrected and resubmitted`,
          after: { status, participantId: participant.id, duplicateFlags: flags },
          ipHash: submission.ipHash,
        },
        tx,
      );
    });
    if (files.photoId && participant.photoFileId) await discardUploads([participant.photoFileId]);
    scheduleNotices(submissionNotices(user, personName, shape, team, registration.reference, status, true));
    return { registrationId: registration.id, reference: registration.reference };
  } catch (error) {
    await discardUploads(stored);
    throw error;
  }
}
