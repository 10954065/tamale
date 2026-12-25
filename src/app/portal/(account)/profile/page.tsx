import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { ProfileForm } from "@/components/account/account-forms";
import { DetailList, Panel, PanelSkeleton, PortalHeader } from "@/components/portal/portal-ui";
import { signOutAction } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";
import { ROLE_META } from "@/lib/permissions/catalog";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Profile" };

const LINK_CLASS = "font-semibold text-forest-700 hover:underline";

function SecurityPanel() {
  return (
    <Panel title="Security">
      <div className="space-y-4 text-sm">
        <div className="flex gap-3">
          <KeyRound className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
          <div>
            <p className="font-semibold text-charcoal">Password</p>
            <p className="text-charcoal-500">Use a password you do not use anywhere else.</p>
            <Link href="/portal/change-password" className={`mt-1 inline-block ${LINK_CLASS}`}>
              Change password
            </Link>
          </div>
        </div>
        <div className="flex gap-3 border-t border-sand-200 pt-4">
          <LogOut className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
          <div>
            <p className="font-semibold text-charcoal">Sign out everywhere</p>
            <p className="text-charcoal-500">Ends your session on this and every other device, such as a shared computer.</p>
            <form action={signOutAction}>
              <button type="submit" className="mt-1 font-semibold text-danger hover:underline">
                Sign out of all devices
              </button>
            </form>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function DataRightsPanel() {
  return (
    <Panel title="Your data">
      <div className="flex gap-3 text-sm text-charcoal-700">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-forest-700" aria-hidden />
        <p>
          Under Ghana&apos;s Data Protection Act, 2012 (Act 843) you may ask to see, correct or delete the personal information held
          about you. Read the{" "}
          <Link href="/privacy" className={LINK_CLASS}>
            privacy notice
          </Link>{" "}
          or{" "}
          <Link href="/contact" className={LINK_CLASS}>
            contact the organisers
          </Link>
          .
        </p>
      </div>
    </Panel>
  );
}

async function AccountDetails() {
  const user = await requireUser();
  const roles = user.roles.length > 0 ? user.roles.map((role) => ROLE_META[role].name).join(", ") : "Participant";
  return (
    <Panel title="Your details">
      <div className="mb-6">
        <DetailList
          items={[
            { label: "Email address", value: user.email },
            { label: "Roles", value: roles },
          ]}
        />
        <p className="mt-3 text-xs text-charcoal-500">To change the email address on your account, contact the organisers.</p>
      </div>
      <ProfileForm name={user.name} phone={formatPhone(user.phone)} />
    </Panel>
  );
}

export default function PortalProfilePage() {
  return (
    <>
      <PortalHeader eyebrow="Account" title="Profile" description="Your contact details and account security." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <Suspense fallback={<PanelSkeleton rows={4} />}>
            <AccountDetails />
          </Suspense>
        </div>
        <div className="space-y-6">
          <SecurityPanel />
          <DataRightsPanel />
        </div>
      </div>
    </>
  );
}
