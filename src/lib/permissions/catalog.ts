import type { RoleKey } from "@/generated/prisma/enums";

/**
 * Permission catalogue. Keys are stored in the `Permission` table by the seed and
 * mapped to roles through `RolePermission`, so administrators can audit and adjust
 * them. All checks are enforced on the server.
 */
export const PERMISSIONS = {
  "dashboard.view": { name: "View operations dashboard", group: "General" },

  "teams.view": { name: "View teams", group: "Registration" },
  "teams.review": { name: "Approve, reject or request corrections for teams", group: "Registration" },
  "teams.edit": { name: "Edit team information and logos", group: "Registration" },
  "teams.suspend": { name: "Suspend or reinstate teams", group: "Registration" },

  "participants.view": { name: "View participants", group: "Registration" },
  "participants.review": { name: "Approve, reject or request corrections for participants", group: "Registration" },
  "participants.edit": { name: "Edit participant details", group: "Registration" },
  "participants.viewSensitive": {
    name: "View identification numbers, emergency contacts and private documents",
    group: "Registration",
  },
  "participants.suspend": { name: "Suspend or reinstate participants", group: "Registration" },
  "participants.changeAffiliation": { name: "Change a participant's team affiliation", group: "Registration" },
  "duplicates.review": { name: "Review possible duplicate registrations", group: "Registration" },

  "accreditation.view": { name: "View accreditation", group: "Accreditation" },
  "accreditation.generate": { name: "Issue accreditation and generate badges", group: "Accreditation" },
  "accreditation.print": { name: "Print, reprint and download badges", group: "Accreditation" },
  "accreditation.revoke": { name: "Suspend, revoke or replace accreditation", group: "Accreditation" },
  "accreditation.templates": { name: "Manage badge and lanyard templates", group: "Accreditation" },

  "verification.scan": { name: "Verify accreditation (scan / manual search)", group: "Verification" },
  "verification.checkin": { name: "Record entry at checkpoints", group: "Verification" },
  "verification.manage": { name: "Manage checkpoints and access areas", group: "Verification" },

  "competition.manage": { name: "Manage categories, stages, groups and fixtures", group: "Competition" },
  "fixtures.publish": { name: "Publish fixtures and schedule changes", group: "Competition" },
  "matches.operate": { name: "Operate live matches and record events", group: "Competition" },
  "results.submit": { name: "Submit match results", group: "Competition" },
  "results.approve": { name: "Approve match results", group: "Competition" },

  "content.manage": { name: "Manage news, announcements, gallery and pages", group: "Content" },
  "sponsors.manage": { name: "Manage sponsors", group: "Content" },

  "reports.view": { name: "View and export reports", group: "Reports" },

  "users.manage": { name: "Manage user accounts and role assignments", group: "Administration" },
  "roles.manage": { name: "Change role permissions", group: "Administration" },
  "settings.manage": { name: "Manage tournament settings", group: "Administration" },
  "audit.view": { name: "View audit logs", group: "Administration" },
} as const satisfies Record<string, { name: string; group: string }>;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

export function isPermissionKey(value: string): value is PermissionKey {
  return Object.prototype.hasOwnProperty.call(PERMISSIONS, value);
}

export const ROLE_META: Record<RoleKey, { name: string; description: string; isAdministrative: boolean }> = {
  SUPER_ADMIN: {
    name: "Super Administrator",
    description: "Unrestricted access to every part of the platform.",
    isAdministrative: true,
  },
  TOURNAMENT_DIRECTOR: {
    name: "Tournament Director",
    description: "Runs the tournament: registrations, competition, accreditation, content and settings.",
    isAdministrative: true,
  },
  REGISTRATION_ADMIN: {
    name: "Registration Administrator",
    description: "Reviews and approves team and participant registrations.",
    isAdministrative: true,
  },
  TEAM_MANAGER: {
    name: "Team Manager",
    description: "Manages their own team's profile, roster and accreditation downloads.",
    isAdministrative: false,
  },
  ACCREDITATION_OFFICER: {
    name: "Accreditation Officer",
    description: "Issues, prints and manages accreditation badges.",
    isAdministrative: true,
  },
  TECHNICAL_COMMITTEE: {
    name: "Technical Committee",
    description: "Manages competition structure, fixtures and approves results.",
    isAdministrative: true,
  },
  REFEREE: {
    name: "Referee",
    description: "Records events and submits results for assigned matches only.",
    isAdministrative: false,
  },
  MATCH_OPERATOR: {
    name: "Match Operator",
    description: "Operates live scoring and submits match results.",
    isAdministrative: true,
  },
  MEDIA_ADMIN: {
    name: "Media Administrator",
    description: "Publishes news, announcements, gallery and sponsor content.",
    isAdministrative: true,
  },
  VERIFICATION_OFFICER: {
    name: "Verification Officer",
    description: "Scans accreditation and records entry at checkpoints.",
    isAdministrative: true,
  },
  PLAYER: {
    name: "Player",
    description: "Views and maintains their own registration and accreditation.",
    isAdministrative: false,
  },
  COACH: {
    name: "Coach",
    description: "Views and maintains their own registration and accreditation.",
    isAdministrative: false,
  },
};

const DIRECTOR_EXCLUDED: PermissionKey[] = ["roles.manage"];

/** Default role → permission mapping, applied by the seed. Editable afterwards (except Super Admin). */
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  TOURNAMENT_DIRECTOR: ALL_PERMISSIONS.filter((key) => !DIRECTOR_EXCLUDED.includes(key)),
  REGISTRATION_ADMIN: [
    "dashboard.view",
    "teams.view",
    "teams.review",
    "teams.edit",
    "teams.suspend",
    "participants.view",
    "participants.review",
    "participants.edit",
    "participants.viewSensitive",
    "participants.suspend",
    "participants.changeAffiliation",
    "duplicates.review",
    "accreditation.view",
    "reports.view",
  ],
  ACCREDITATION_OFFICER: [
    "dashboard.view",
    "teams.view",
    "participants.view",
    "accreditation.view",
    "accreditation.generate",
    "accreditation.print",
    "accreditation.revoke",
    "accreditation.templates",
    "verification.scan",
    "reports.view",
  ],
  TECHNICAL_COMMITTEE: [
    "dashboard.view",
    "teams.view",
    "participants.view",
    "competition.manage",
    "fixtures.publish",
    "matches.operate",
    "results.submit",
    "results.approve",
    "reports.view",
  ],
  MATCH_OPERATOR: ["dashboard.view", "matches.operate", "results.submit"],
  MEDIA_ADMIN: ["dashboard.view", "content.manage", "sponsors.manage"],
  VERIFICATION_OFFICER: ["verification.scan", "verification.checkin"],
  // Scoped roles: their access is granted by ownership checks, not global permissions.
  TEAM_MANAGER: [],
  REFEREE: [],
  PLAYER: [],
  COACH: [],
};
