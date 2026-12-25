import type { Metadata } from "next";
import { PortalShell } from "@/components/layout/portal-shell";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Portal", template: "%s · Portal" },
  robots: { index: false, follow: false },
};

/** Every portal page needs a request-time session check, so navigations may block. */
export const instant = false;

export default async function PortalAccountLayout({ children }: LayoutProps<"/portal">) {
  const user = await requireUser("/portal/dashboard");
  return <PortalShell user={user}>{children}</PortalShell>;
}
