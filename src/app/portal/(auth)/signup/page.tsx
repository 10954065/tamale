import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignupForm } from "@/components/account/account-forms";
import { AuthHeading, FormSkeleton } from "@/components/account/auth-heading";
import { PASSWORD_POLICY_HINT } from "@/lib/auth/password";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create an account" };

async function SignupContent() {
  if (await getCurrentUser()) redirect("/portal");
  return <SignupForm passwordHint={PASSWORD_POLICY_HINT} />;
}

export default function SignupPage() {
  return (
    <>
      <AuthHeading eyebrow="Participant portal" title="Create an account">
        One account lets you register a team or yourself and follow every step of the review.
      </AuthHeading>
      <Suspense fallback={<FormSkeleton fields={5} />}>
        <SignupContent />
      </Suspense>
      <p className="mt-8 border-t border-sand-300 pt-6 text-sm text-charcoal-500">
        Already have an account?{" "}
        <Link href="/portal/login" className="font-semibold text-forest-800 underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
