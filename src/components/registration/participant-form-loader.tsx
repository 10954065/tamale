import { Users } from "lucide-react";
import {
  ParticipantRegistrationForm,
  type ParticipantFormKind,
  type ParticipantFormProps,
} from "@/components/registration/participant-form";
import { GateView, Notice } from "@/components/registration/registration-page";
import { hasPermission } from "@/lib/auth/session";
import { firstParam } from "@/lib/search-params";
import type { CurrentEdition } from "@/lib/tournament";
import { listApprovedTeamOptions, resolveFormGate } from "@/services/registrations/options";
import { registrationRules } from "@/services/registrations/shared";

const PATHS: Record<ParticipantFormKind, string> = {
  PLAYER: "/register/player",
  COACH: "/register/coach",
  OFFICIAL: "/register/official",
};

function ageNote(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return `Players must be ${min} to ${max} years old when the tournament starts.`;
  if (min !== null) return `Players must be at least ${min} years old when the tournament starts.`;
  if (max !== null) return `Players must be ${max} years old or younger when the tournament starts.`;
  return null;
}

/** The identity and age rules a participant form shows, from the edition's settings. */
export function participantFormRules(edition: CurrentEdition): ParticipantFormProps["rules"] {
  const rules = registrationRules(edition);
  return {
    requireIdNumber: rules.requireIdNumber,
    requireIdDocument: rules.requireIdDocument,
    ageNote: ageNote(rules.minPlayerAge, rules.maxPlayerAge),
  };
}

/** Loads what a player, coach or official form needs, or explains why it cannot be used yet. */
export async function ParticipantFormLoader({
  kind,
  searchParams,
}: {
  kind: ParticipantFormKind;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const requestedTeam = firstParam((await searchParams).team);
  const callbackPath = requestedTeam && /^[a-z0-9]{20,40}$/.test(requestedTeam) ? `${PATHS[kind]}?team=${requestedTeam}` : PATHS[kind];
  const gate = await resolveFormGate(kind);
  if (gate.state !== "READY") return <GateView gate={gate} callbackPath={callbackPath} />;

  const teams = await listApprovedTeamOptions(gate.edition);
  if (kind !== "OFFICIAL" && teams.length === 0) {
    return (
      <Notice icon={<Users className="size-6" />} title="No teams are approved yet">
        Players and coaches register under an approved team. Once your team manager&apos;s entry has been approved, come back to register.
      </Notice>
    );
  }
  return (
    <ParticipantRegistrationForm
      kind={kind}
      teams={teams}
      managedTeamIds={teams.filter((team) => gate.user.managedTeamIds.includes(team.id)).map((team) => team.id)}
      isStaff={hasPermission(gate.user, "participants.edit")}
      defaultTeamId={requestedTeam}
      rules={participantFormRules(gate.edition)}
    />
  );
}
