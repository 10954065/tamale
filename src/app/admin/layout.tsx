import type { Metadata } from "next";
import { AdminShell } from "@/components/layout/admin-shell";
import { requireAdminArea } from "@/lib/auth/session";
import { getSiteBranding } from "@/lib/tournament";

export const metadata: Metadata = { title: { default: "Control centre", template: "%s · Control centre" }, robots: { index: false } };

/** Administration requires a request-time session check, so navigations are allowed to block. */
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const [user, branding] = await Promise.all([requireAdminArea("/admin"), getSiteBranding()]);
  return (
    <AdminShell user={user} tournamentName={branding.name}>
      {children}
    </AdminShell>
  );
}
