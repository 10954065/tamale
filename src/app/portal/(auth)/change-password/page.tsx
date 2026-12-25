import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePasswordForm } from "@/components/account/account-forms";
import { AuthHeading, AuthNotice, FormSkeleton } from "@/components/account/auth-heading";
import { PASSWORD_POLICY_HINT } from "@/lib/auth/password";
import { CHANGE_PASSWORD_PATH, requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Change password" };

async function ChangePasswordContent() {
  const user = await requireUser(CHANGE_PASSWORD_PATH, { allowPendingPasswordChange: true });
  return (
    <>
      {user.mustChangePassword ? (
        <AuthNotice>
          Your account was set up with a temporary password. Choose your own password to continue.
        </AuthNotice>
      ) : null}
      <ChangePasswordForm email={user.email} forced={user.mustChangePassword} passwordHint={PASSWORD_POLICY_HINT} />
      {user.mustChangePassword ? null : (
        <p className="mt-8 border-t border-sand-300 pt-6 text-sm text-charcoal-500">
          <Link href="/portal/profile" className="font-semibold text-forest-800 underline-offset-4 hover:underline">
            Back to your profile
          </Link>
        </p>
      )}
    </>
  );
}

export default function ChangePasswordPage() {
  return (
    <>
      <AuthHeading eyebrow="Account security" title="Change password">
        Changing your password signs you out on your other devices.
      </AuthHeading>
      <Suspense fallback={<FormSkeleton fields={3} />}>
        <ChangePasswordContent />
      </Suspense>
    </>
  );
}
