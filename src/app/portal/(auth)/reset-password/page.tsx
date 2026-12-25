import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/account/account-forms";
import { AuthHeading, FormSkeleton } from "@/components/account/auth-heading";
import { PASSWORD_POLICY_HINT } from "@/lib/auth/password";
import { isWellFormedResetToken } from "@/lib/auth/tokens";
import { firstParam } from "@/lib/search-params";
import { isResetTokenUsable } from "@/services/account/passwords";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

function ExpiredLink() {
  return (
    <div className="space-y-4 rounded-lg border border-warning/30 bg-warning/8 p-5 text-sm text-charcoal-700">
      <p className="font-semibold text-charcoal">This reset link cannot be used.</p>
      <p>Links expire after 60 minutes and work only once. Requesting a new link cancels any earlier ones.</p>
      <Link
        href="/portal/forgot-password"
        className="inline-flex h-10 items-center rounded-lg bg-forest-800 px-4 font-display font-bold uppercase tracking-wide text-cream hover:bg-forest-700"
      >
        Request a new link
      </Link>
    </div>
  );
}

async function ResetContent({ searchParams }: { searchParams: PageProps<"/portal/reset-password">["searchParams"] }) {
  const token = firstParam((await searchParams).token);
  if (!isWellFormedResetToken(token) || !(await isResetTokenUsable(token))) return <ExpiredLink />;
  return <ResetPasswordForm token={token} passwordHint={PASSWORD_POLICY_HINT} />;
}

export default function ResetPasswordPage({ searchParams }: PageProps<"/portal/reset-password">) {
  return (
    <>
      <AuthHeading eyebrow="Account help" title="New password">
        Choose a new password for your account. You will be signed out on every device.
      </AuthHeading>
      <Suspense fallback={<FormSkeleton />}>
        <ResetContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
