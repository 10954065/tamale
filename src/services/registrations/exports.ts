import "server-only";
import { hasPermission, type CurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate, fullName, humanize } from "@/lib/format";
import { participantRoleLabel } from "@/lib/registrations/choices";
import { formatPhone } from "@/lib/phone";
import type { ExportColumn, ExportTable } from "@/lib/reports/table-export";
import { ACCREDITATION_STATUS, REGISTRATION_KIND_LABEL, REGISTRATION_STATUS } from "@/lib/status-labels";
import { getCurrentEdition } from "@/lib/tournament";
import { registrationWhere, type RegistrationFilters } from "@/services/registrations/admin";

const EXPORT_LIMIT = 5000;

/**
 * Registration list export. Identification numbers, dates of birth and emergency
 * contacts are never exported; phone numbers and emails only for staff allowed to see
 * them (participants.viewSensitive).
 */
export async function registrationExportTable(viewer: CurrentUser, filters: RegistrationFilters, filterSummary: string): Promise<ExportTable> {
  const edition = await getCurrentEdition();
  const withContacts = hasPermission(viewer, "participants.viewSensitive");
  const columns: ExportColumn[] = [
    { key: "reference", header: "Reference", width: 20 },
    { key: "kind", header: "Type", width: 9 },
    { key: "status", header: "Status", width: 18 },
    { key: "name", header: "Name", width: 26 },
    { key: "team", header: "Team / organisation", width: 24 },
    { key: "category", header: "Category", width: 16 },
    { key: "role", header: "Role / position", width: 18 },
    { key: "jersey", header: "No.", width: 6 },
    { key: "gender", header: "Gender", width: 9 },
    { key: "submitted", header: "Submitted", width: 13 },
    { key: "reviewed", header: "Reviewed", width: 13 },
  ];
  if (withContacts) {
    columns.push({ key: "phone", header: "Phone", width: 16 }, { key: "email", header: "Email", width: 28 });
  }
  if (!edition) return { title: "Registrations", subtitle: "No active tournament edition", sheetName: "Registrations", columns, rows: [] };

  const rows = await db.registration.findMany({
    where: registrationWhere(viewer, edition.id, filters),
    orderBy: [{ kind: "asc" }, { reference: "asc" }],
    take: EXPORT_LIMIT,
    select: {
      reference: true,
      kind: true,
      status: true,
      submittedAt: true,
      reviewedAt: true,
      team: { select: { name: true, managerName: true, managerPhone: true, managerEmail: true, category: { select: { name: true } } } },
      affiliatedTeam: { select: { name: true, category: { select: { name: true } } } },
      participant: {
        select: {
          firstName: true,
          lastName: true,
          otherNames: true,
          type: true,
          officialRole: true,
          organisation: true,
          gender: true,
          phone: true,
          email: true,
          player: { select: { jerseyNumber: true, position: true } },
        },
      },
    },
  });

  return {
    title: `${edition.tournament.name} ${edition.year}: registrations`,
    subtitle: `${rows.length} record(s)${filterSummary ? ` · ${filterSummary}` : ""}`,
    sheetName: "Registrations",
    columns,
    rows: rows.map((row) => {
      const person = row.participant;
      const team = row.team ?? row.affiliatedTeam;
      return {
        reference: row.reference,
        kind: REGISTRATION_KIND_LABEL[row.kind],
        status: REGISTRATION_STATUS[row.status].label,
        name: row.team ? row.team.name : person ? fullName(person) : "",
        team: row.team ? `Manager: ${row.team.managerName}` : (row.affiliatedTeam?.name ?? person?.organisation ?? ""),
        category: team?.category.name ?? "",
        role: person ? participantRoleLabel(person.player?.position ?? person.officialRole ?? person.type) : "",
        jersey: person?.player?.jerseyNumber ?? null,
        gender: person?.gender ? humanize(person.gender) : "",
        submitted: row.submittedAt ? formatDate(row.submittedAt) : "",
        reviewed: row.reviewedAt ? formatDate(row.reviewedAt) : "",
        phone: formatPhone(row.team?.managerPhone ?? person?.phone ?? null),
        email: row.team?.managerEmail ?? person?.email ?? "",
      };
    }),
  };
}

/**
 * A team's roster for its manager (or staff with teams.view). Returns null when the
 * user may not see the team. Contains no contact or identification details.
 */
export async function rosterExportTable(user: CurrentUser, teamId: string): Promise<ExportTable | null> {
  if (!user.managedTeamIds.includes(teamId) && !hasPermission(user, "teams.view")) return null;
  const edition = await getCurrentEdition();
  if (!edition) return null;
  const team = await db.team.findFirst({
    where: { id: teamId, editionId: edition.id, deletedAt: null },
    select: {
      name: true,
      category: { select: { name: true } },
      participants: {
        where: { deletedAt: null },
        orderBy: [{ type: "asc" }, { lastName: "asc" }],
        select: {
          firstName: true,
          lastName: true,
          otherNames: true,
          type: true,
          officialRole: true,
          player: { select: { jerseyNumber: true, position: true } },
          coach: { select: { role: true } },
          registration: { select: { reference: true, status: true } },
          accreditations: { where: { currentForParticipantId: { not: null } }, select: { number: true, status: true }, take: 1 },
        },
      },
    },
  });
  if (!team) return null;

  const members = team.participants.toSorted((a, b) => {
    if (a.type !== b.type) return a.type === "PLAYER" ? -1 : b.type === "PLAYER" ? 1 : 0;
    return (a.player?.jerseyNumber ?? 999) - (b.player?.jerseyNumber ?? 999);
  });
  return {
    title: `${team.name}: team roster`,
    subtitle: `${team.category.name} · ${edition.tournament.name} ${edition.year} · ${members.length} member(s)`,
    sheetName: "Roster",
    columns: [
      { key: "jersey", header: "No.", width: 6 },
      { key: "name", header: "Name", width: 30 },
      { key: "role", header: "Role / position", width: 20 },
      { key: "status", header: "Registration", width: 20 },
      { key: "reference", header: "Reference", width: 20 },
      { key: "accreditation", header: "Accreditation", width: 22 },
    ],
    rows: members.map((member) => {
      const accreditation = member.accreditations[0];
      return {
        jersey: member.player?.jerseyNumber ?? null,
        name: fullName(member),
        role: participantRoleLabel(member.player?.position ?? member.coach?.role ?? member.officialRole ?? member.type),
        status: member.registration ? REGISTRATION_STATUS[member.registration.status].label : "Not registered",
        reference: member.registration?.reference ?? "",
        accreditation: accreditation ? `${accreditation.number} (${ACCREDITATION_STATUS[accreditation.status].label})` : "Not issued",
      };
    }),
  };
}
