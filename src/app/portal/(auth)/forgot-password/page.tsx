import Link from "next/link";
import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/account/account-forms";
import { AuthHeading } from "@/components/account/auth-heading";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading eyebrow="Account help" title="Forgot password">
        Enter the email address you signed up with and we will send you a link to choose a new password.
      </AuthHeading>
      <ForgotPasswordForm />
      <p className="mt-8 border-t border-sand-300 pt-6 text-sm text-charcoal-500">
        Remembered it?{" "}
        <Link href="/portal/login" className="font-semibold text-forest-800 underline-offset-4 hover:underline">
          Back to sign in
        </Link>
        . No access to your email any more?{" "}
        <Link href="/contact" className="font-semibold text-forest-800 underline-offset-4 hover:underline">
          Contact the organisers
        </Link>
        .
      </p>
    </>
  );
}
