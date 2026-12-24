import type { RoleKey } from "@/generated/prisma/enums";
import type { PermissionKey } from "@/lib/permissions/catalog";

export interface NavItem {
  href: string;
  label: string;
}

export const PUBLIC_NAV: NavItem[] = [
  { href: "/fixtures", label: "Fixtures" },
  { href: "/results", label: "Results" },
  { href: "/standings", label: "Standings" },
  { href: "/teams", label: "Teams" },
  { href: "/statistics", label: "Statistics" },
  { href: "/news", label: "News" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About" },
];

export type AdminIconName =
  | "dashboard"
  | "inbox"
  | "shield"
  | "user"
  | "whistle"
  | "badge"
  | "badgeId"
  | "printer"
  | "palette"
  | "scan"
  | "calendar"
  | "activity"
  | "trophy"
  | "chart"
  | "newspaper"
  | "image"
  | "handshake"
  | "file"
  | "users"
  | "settings"
  | "history";

export interface AdminNavItem extends NavItem {
  icon: AdminIconName;
  /** Visible when the user has ANY of these permissions. */
  permissions: PermissionKey[];
  /** Also visible to users holding one of these (scoped) roles. */
  roles?: RoleKey[];
  exact?: boolean;
}

export interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: "dashboard", permissions: ["dashboard.view"], exact: true }],
  },
  {
    label: "Registration",
    items: [
      { href: "/admin/registrations", label: "Registrations", icon: "inbox", permissions: ["teams.view", "participants.view"] },
      { href: "/admin/teams", label: "Teams", icon: "shield", permissions: ["teams.view"] },
      { href: "/admin/players", label: "Players", icon: "user", permissions: ["participants.view"] },
      { href: "/admin/coaches", label: "Coaches", icon: "whistle", permissions: ["participants.view"] },
      { href: "/admin/officials", label: "Officials", icon: "badge", permissions: ["participants.view"] },
    ],
  },
  {
    label: "Accreditation",
    items: [
      { href: "/admin/accreditation", label: "Accreditation", icon: "badgeId", permissions: ["accreditation.view"], exact: true },
      { href: "/admin/accreditation/print", label: "Print centre", icon: "printer", permissions: ["accreditation.print"] },
      {
        href: "/admin/accreditation/templates",
        label: "Badge & lanyard",
        icon: "palette",
        permissions: ["accreditation.templates"],
      },
      { href: "/admin/verification", label: "Verification", icon: "scan", permissions: ["verification.scan", "verification.manage"] },
    ],
  },
  {
    label: "Competition",
    items: [
      { href: "/admin/fixtures", label: "Fixtures", icon: "calendar", permissions: ["competition.manage", "fixtures.publish"] },
      {
        href: "/admin/matches",
        label: "Match centre",
        icon: "activity",
        permissions: ["matches.operate", "results.submit", "results.approve"],
        roles: ["REFEREE"],
      },
      { href: "/admin/standings", label: "Standings", icon: "trophy", permissions: ["competition.manage", "results.approve"] },
      { href: "/admin/statistics", label: "Statistics", icon: "chart", permissions: ["competition.manage", "results.approve"] },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/news", label: "News & announcements", icon: "newspaper", permissions: ["content.manage"] },
      { href: "/admin/gallery", label: "Gallery", icon: "image", permissions: ["content.manage"] },
      { href: "/admin/sponsors", label: "Sponsors", icon: "handshake", permissions: ["sponsors.manage"] },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/admin/reports", label: "Reports", icon: "file", permissions: ["reports.view"] },
      { href: "/admin/users", label: "Users & roles", icon: "users", permissions: ["users.manage", "roles.manage"] },
      { href: "/admin/settings", label: "Settings", icon: "settings", permissions: ["settings.manage"] },
      { href: "/admin/audit-logs", label: "Audit logs", icon: "history", permissions: ["audit.view"] },
    ],
  },
];

export function visibleAdminNav(
  permissions: readonly PermissionKey[],
  roles: readonly RoleKey[],
  isSuperAdmin: boolean,
): AdminNavGroup[] {
  return ADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        isSuperAdmin ||
        item.permissions.some((permission) => permissions.includes(permission)) ||
        (item.roles ?? []).some((role) => roles.includes(role)),
    ),
  })).filter((group) => group.items.length > 0);
}

export interface PortalNavItem extends NavItem {
  teamOnly?: boolean;
}

export const PORTAL_NAV: PortalNavItem[] = [
  { href: "/portal/dashboard", label: "Dashboard" },
  { href: "/portal/team", label: "My team", teamOnly: true },
  { href: "/portal/roster", label: "Roster", teamOnly: true },
  { href: "/portal/registrations", label: "Registrations" },
  { href: "/portal/accreditation", label: "Accreditation" },
  { href: "/portal/documents", label: "Documents" },
  { href: "/portal/notifications", label: "Notifications" },
  { href: "/portal/profile", label: "Profile" },
];
