import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { RoleKey } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db";
import { AppError } from "@/lib/actions";
import { ALL_PERMISSIONS, isPermissionKey, type PermissionKey } from "@/lib/permissions/catalog";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  roles: RoleKey[];
  permissions: PermissionKey[];
  managedTeamIds: string[];
  isSuperAdmin: boolean;
  mustChangePassword: boolean;
}

/**
 * Data Access Layer entry point. Resolves the signed-in user from the session and
 * re-validates it against the database on every request (active flag, session
 * version, roles), so revoked access takes effect immediately.
 *
 * Uncached: server actions use this directly. An action can change the user (password,
 * profile, sign-out) and the page Next.js renders in the same request must see that
 * change, so the action must not fill the per-render cache below with a stale copy.
 */
export async function readCurrentUser(): Promise<CurrentUser | null> {
  // The session is request data: opt out of prerendering before Auth.js runs
  // (it uses crypto randomness, which Cache Components forbids during prerender).
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      teamManagers: { select: { teamId: true } },
    },
  });
  if (!user || !user.isActive || user.deletedAt) return null;
  if ((session.user.sessionVersion ?? 1) !== user.sessionVersion) return null;

  const roles = [...new Set(user.roles.map((assignment) => assignment.role.key))];
  const isSuperAdmin = roles.includes("SUPER_ADMIN");
  const permissions = isSuperAdmin
    ? [...ALL_PERMISSIONS]
    : [
        ...new Set(
          user.roles
            .flatMap((assignment) => assignment.role.permissions.map((link) => link.permission.key))
            .filter(isPermissionKey),
        ),
      ];

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    roles,
    permissions,
    managedTeamIds: user.teamManagers.map((manager) => manager.teamId),
    isSuperAdmin,
    mustChangePassword: user.mustChangePassword,
  };
}

/** The signed-in user, looked up once per render and shared by every page, layout and component. */
export const getCurrentUser = cache(readCurrentUser);

/**
 * Invalidates every existing session for a user (sign-out, password change, role
 * change, deactivation). Pass a transaction client to bump it atomically with the change.
 */
export async function invalidateUserSessions(
  userId: string,
  client: PrismaClient | Prisma.TransactionClient = db,
): Promise<void> {
  await client.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });
}

export function hasPermission(user: CurrentUser | null, ...required: PermissionKey[]): boolean {
  if (!user) return false;
  if (user.isSuperAdmin) return true;
  return required.some((permission) => user.permissions.includes(permission));
}

export function hasRole(user: CurrentUser | null, role: RoleKey): boolean {
  return Boolean(user?.roles.includes(role));
}

/**
 * Administration area access: any global permission, or the scoped REFEREE role
 * (referees only see the Match centre, limited to matches they are assigned to).
 */
export function canAccessAdmin(user: CurrentUser | null): boolean {
  return Boolean(user && (user.isSuperAdmin || user.permissions.length > 0 || user.roles.includes("REFEREE")));
}

/** Whether the user may manage the given team (team managers only see their own team). */
export function canManageTeam(user: CurrentUser | null, teamId: string): boolean {
  if (!user) return false;
  if (hasPermission(user, "teams.edit")) return true;
  return user.managedTeamIds.includes(teamId);
}

function loginPath(callbackPath?: string): string {
  return callbackPath ? `/portal/login?callbackUrl=${encodeURIComponent(callbackPath)}` : "/portal/login";
}

export const CHANGE_PASSWORD_PATH = "/portal/change-password";

interface GuardOptions {
  /** Only the change-password flow may be used while a temporary password is pending. */
  allowPendingPasswordChange?: boolean;
}

// ── Page guards (redirect) ──────────────────────────────────────────────────

/**
 * Signed-in page guard. Users still on a temporary (admin-issued or bootstrap)
 * password are sent to change it before they can use any other page.
 */
export async function requireUser(callbackPath?: string, options: GuardOptions = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath(callbackPath));
  if (user.mustChangePassword && !options.allowPendingPasswordChange) redirect(CHANGE_PASSWORD_PATH);
  return user;
}

export async function requirePermission(
  permission: PermissionKey | PermissionKey[],
  callbackPath?: string,
): Promise<CurrentUser> {
  const user = await requireUser(callbackPath);
  const required = Array.isArray(permission) ? permission : [permission];
  if (!hasPermission(user, ...required)) redirect("/forbidden");
  return user;
}

export async function requireAdminArea(callbackPath?: string): Promise<CurrentUser> {
  const user = await requireUser(callbackPath);
  if (!canAccessAdmin(user)) redirect("/forbidden");
  return user;
}

// ── Action guards (throw AppError) ──────────────────────────────────────────

export async function actionUser(options: GuardOptions = {}): Promise<CurrentUser> {
  const user = await readCurrentUser();
  if (!user) throw new AppError("Your session has expired. Please sign in again.", "UNAUTHENTICATED");
  if (user.mustChangePassword && !options.allowPendingPasswordChange) {
    throw new AppError("Please change your temporary password before continuing.", "FORBIDDEN");
  }
  return user;
}

export async function actionPermission(...required: PermissionKey[]): Promise<CurrentUser> {
  const user = await actionUser();
  if (!hasPermission(user, ...required)) {
    throw new AppError("You do not have permission to perform this action.", "FORBIDDEN");
  }
  return user;
}

export function assertTeamAccess(user: CurrentUser, teamId: string): void {
  if (!canManageTeam(user, teamId)) {
    throw new AppError("You can only manage your own team.", "FORBIDDEN");
  }
}
