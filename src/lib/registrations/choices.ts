/**
 * Registration choices and their display labels. Shared by the validation schemas and
 * the client forms, so this module must stay free of server-only imports.
 */
import type { IdentificationType, OfficialRole, PlayingPosition } from "@/generated/prisma/enums";
import { humanize } from "@/lib/format";

/** Ghana's sixteen administrative regions, as stored on teams and participants. */
export const GHANA_REGIONS = [
  "Ahafo Region",
  "Ashanti Region",
  "Bono Region",
  "Bono East Region",
  "Central Region",
  "Eastern Region",
  "Greater Accra Region",
  "North East Region",
  "Northern Region",
  "Oti Region",
  "Savannah Region",
  "Upper East Region",
  "Upper West Region",
  "Volta Region",
  "Western Region",
  "Western North Region",
] as const;

export const PLAYING_POSITIONS = ["GOALKEEPER", "LEFT_WING", "RIGHT_WING", "LEFT_BACK", "CENTRE_BACK", "RIGHT_BACK", "PIVOT"] as const;
export const COACH_ROLES = ["HEAD_COACH", "ASSISTANT_COACH"] as const;
/** Roles registered through the officials form (coaches have their own form). */
export const OFFICIAL_FORM_ROLES = [
  "TEAM_MANAGER",
  "PHYSIOTHERAPIST",
  "TEAM_DOCTOR",
  "REFEREE",
  "TECHNICAL_DELEGATE",
  "MEDIA_REPRESENTATIVE",
  "TOURNAMENT_STAFF",
  "VIP",
  "ORGANISING_COMMITTEE",
] as const;
/** Official roles that belong to a team's bench and therefore need a team. */
export const TEAM_BENCH_ROLES = ["TEAM_MANAGER", "PHYSIOTHERAPIST", "TEAM_DOCTOR"] as const;
export const ID_TYPES = ["GHANA_CARD", "PASSPORT", "VOTER_ID", "BIRTH_CERTIFICATE", "STUDENT_ID", "DRIVERS_LICENCE", "OTHER"] as const;
export const MEDIA_TYPES = ["PRINT", "RADIO", "TELEVISION", "ONLINE", "PHOTOGRAPHY"] as const;

export type OfficialFormRole = (typeof OFFICIAL_FORM_ROLES)[number];

export function isTeamBenchRole(role: string): boolean {
  return (TEAM_BENCH_ROLES as readonly string[]).includes(role);
}


export const POSITION_LABEL: Record<PlayingPosition, string> = {
  GOALKEEPER: "Goalkeeper",
  LEFT_WING: "Left wing",
  RIGHT_WING: "Right wing",
  LEFT_BACK: "Left back",
  CENTRE_BACK: "Centre back",
  RIGHT_BACK: "Right back",
  PIVOT: "Pivot (line player)",
};

export const OFFICIAL_ROLE_LABEL: Record<OfficialRole, string> = {
  HEAD_COACH: "Head coach",
  ASSISTANT_COACH: "Assistant coach",
  TEAM_MANAGER: "Team manager (bench)",
  PHYSIOTHERAPIST: "Physiotherapist",
  TEAM_DOCTOR: "Team doctor",
  REFEREE: "Referee",
  TECHNICAL_DELEGATE: "Technical delegate / table official",
  MEDIA_REPRESENTATIVE: "Media representative",
  TOURNAMENT_STAFF: "Tournament staff / volunteer",
  VIP: "VIP / invited guest",
  ORGANISING_COMMITTEE: "Organising committee",
};

/** Label for a stored playing position, official role or participant type: LEFT_BACK → "Left back". */
export function participantRoleLabel(code: string): string {
  if (Object.hasOwn(POSITION_LABEL, code)) return POSITION_LABEL[code as PlayingPosition];
  if (Object.hasOwn(OFFICIAL_ROLE_LABEL, code)) return OFFICIAL_ROLE_LABEL[code as OfficialRole];
  return humanize(code);
}

export const ID_TYPE_LABEL: Record<IdentificationType, string> = {
  GHANA_CARD: "Ghana Card",
  PASSPORT: "Passport",
  VOTER_ID: "Voter ID",
  BIRTH_CERTIFICATE: "Birth certificate",
  STUDENT_ID: "Student ID",
  DRIVERS_LICENCE: "Driver's licence",
  OTHER: "Other",
};

export const MEDIA_TYPE_LABEL = {
  PRINT: "Print",
  RADIO: "Radio",
  TELEVISION: "Television",
  ONLINE: "Online / digital",
  PHOTOGRAPHY: "Photography",
} as const;
