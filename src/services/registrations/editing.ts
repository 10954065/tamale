import "server-only";
import type { RegistrationKind } from "@/generated/prisma/enums";
import type { CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fileUrl } from "@/lib/files/urls";
import { formatPhone } from "@/lib/phone";
import { canResubmit } from "@/lib/registrations/workflow";
import { getCurrentEdition } from "@/lib/tournament";

/** Form values keyed by field name, as strings, for prefilling a correction form. */
export type FormValues = Record<string, string>;

interface EditableBase {
  registrationId: string;
  reference: string;
  correctionNotes: string | null;
  values: FormValues;
}

export interface EditableTeam extends EditableBase {
  kind: "TEAM";
  categoryName: string;
  logoUrl: string | null;
}

export interface EditableParticipant extends EditableBase {
  kind: Exclude<RegistrationKind, "TEAM">;
  team: { id: string; name: string } | null;
  photoUrl: string | null;
}

export type EditableRegistration = EditableTeam | EditableParticipant;

const text = (value: string | number | null | undefined): string => (value === null || value === undefined ? "" : String(value));

function detailText(details: unknown, key: string): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) return "";
  const value = (details as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

/**
 * A registration the user may correct: it is waiting for corrections and they submitted
 * it (or, for a participant, it is their own record; for a team, they manage it).
 * Returns null otherwise, so the caller shows "not found".
 */
export async function loadEditableRegistration(user: CurrentUser, registrationId: string): Promise<EditableRegistration | null> {
  const edition = await getCurrentEdition();
  if (!edition) return null;
  const registration = await db.registration.findFirst({
    where: { id: registrationId, editionId: edition.id },
    select: {
      id: true,
      reference: true,
      kind: true,
      status: true,
      submittedById: true,
      correctionNotes: true,
      team: {
        select: {
          id: true,
          name: true,
          shortName: true,
          categoryId: true,
          district: true,
          region: true,
          institution: true,
          address: true,
          managerName: true,
          managerPhone: true,
          managerEmail: true,
          altContactName: true,
          altContactPhone: true,
          logoFileId: true,
          category: { select: { name: true } },
        },
      },
      participant: {
        select: {
          userId: true,
          deletedAt: true,
          firstName: true,
          otherNames: true,
          lastName: true,
          dateOfBirth: true,
          gender: true,
          nationality: true,
          region: true,
          district: true,
          phone: true,
          email: true,
          idType: true,
          idNumber: true,
          organisation: true,
          qualifications: true,
          licenceNumber: true,
          mediaConsent: true,
          photoFileId: true,
          officialRole: true,
          team: { select: { id: true, name: true } },
          player: { select: { jerseyNumber: true, position: true, heightCm: true } },
          coach: { select: { role: true, coachingLevel: true } },
          official: { select: { role: true, details: true } },
          emergencyContact: { select: { name: true, relationship: true, phone: true } },
        },
      },
    },
  });
  if (!registration || !canResubmit(registration.status)) return null;
  const base = { registrationId: registration.id, reference: registration.reference, correctionNotes: registration.correctionNotes };

  const team = registration.team;
  if (registration.kind === "TEAM" && team) {
    if (registration.submittedById !== user.id && !user.managedTeamIds.includes(team.id)) return null;
    return {
      ...base,
      kind: "TEAM",
      categoryName: team.category.name,
      logoUrl: fileUrl(team.logoFileId),
      values: {
        name: team.name,
        shortName: text(team.shortName),
        categoryId: team.categoryId,
        district: team.district,
        region: team.region,
        institution: text(team.institution),
        address: text(team.address),
        managerName: team.managerName,
        managerPhone: formatPhone(team.managerPhone),
        managerEmail: team.managerEmail,
        altContactName: text(team.altContactName),
        altContactPhone: formatPhone(team.altContactPhone),
      },
    };
  }

  const person = registration.participant;
  if (registration.kind === "TEAM" || !person || person.deletedAt) return null;
  if (registration.submittedById !== user.id && person.userId !== user.id) return null;
  const details = person.official?.details;
  return {
    ...base,
    kind: registration.kind,
    team: person.team,
    photoUrl: fileUrl(person.photoFileId),
    values: {
      firstName: person.firstName,
      otherNames: text(person.otherNames),
      lastName: person.lastName,
      dateOfBirth: person.dateOfBirth ? person.dateOfBirth.toISOString().slice(0, 10) : "",
      gender: text(person.gender),
      nationality: text(person.nationality),
      region: text(person.region),
      district: text(person.district),
      phone: formatPhone(person.phone),
      email: text(person.email),
      idType: text(person.idType),
      idNumber: text(person.idNumber),
      emergencyName: text(person.emergencyContact?.name),
      emergencyRelationship: text(person.emergencyContact?.relationship),
      emergencyPhone: formatPhone(person.emergencyContact?.phone),
      mediaConsent: person.mediaConsent ? "on" : "",
      teamId: text(person.team?.id),
      jerseyNumber: text(person.player?.jerseyNumber),
      position: text(person.player?.position),
      heightCm: text(person.player?.heightCm),
      coachRole: text(person.coach?.role),
      coachingLevel: text(person.coach?.coachingLevel),
      officialRole: text(person.official?.role ?? person.officialRole),
      organisation: text(person.organisation),
      licenceNumber: text(person.licenceNumber),
      qualifications: text(person.qualifications),
      refereeGrade: detailText(details, "refereeGrade"),
      mediaOutlet: detailText(details, "mediaOutlet"),
      mediaType: detailText(details, "mediaType"),
      pressCardNumber: detailText(details, "pressCardNumber"),
      department: detailText(details, "department"),
      title: detailText(details, "title"),
      portfolio: detailText(details, "portfolio"),
    },
  };
}
