import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignupForm } from "@/components/account/account-forms";
import { AuthHeading, FormSkeleton } from "@/components/account/auth-heading";
import { PASSWORD_POLICY_HINT } from "@/lib/auth/password";
import { getCurrentUser } from "@/lib/auth/session";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { firstParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Create an account" };

type SearchParams = PageProps<"/portal/signup">["searchParams"];

async function callbackFrom(searchParams: SearchParams): Promise<string | undefined> {
  const requested = firstParam((await searchParams).callbackUrl);
  return requested ? safeCallbackPath(requested, "/portal/dashboard") : undefined;
}

async function SignupContent({ searchParams }: { searchParams: SearchParams }) {
  const callbackUrl = await callbackFrom(searchParams);
  if (await getCurrentUser()) redirect(callbackUrl ?? "/portal");
  return <SignupForm passwordHint={PASSWORD_POLICY_HINT} callbackUrl={callbackUrl} />;
}

async function SignInLink({ searchParams }: { searchParams: SearchParams }) {
  const callbackUrl = await callbackFrom(searchParams);
  return (
    <Link
      href={callbackUrl ? `/portal/login?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/portal/login"}
      className="font-semibold text-forest-800 underline-offset-4 hover:underline"
    >
      Sign in
    </Link>
  );
}

export default function SignupPage({ searchParams }: PageProps<"/portal/signup">) {
  return (
    <>
      <AuthHeading eyebrow="Participant portal" title="Create an account">
        One account lets you register a team or yourself and follow every step of the review.
      </AuthHeading>
      <Suspense fallback={<FormSkeleton fields={5} />}>
        <SignupContent searchParams={searchParams} />
      </Suspense>
      <p className="mt-8 border-t border-sand-300 pt-6 text-sm text-charcoal-500">
        Already have an account?{" "}
        <Suspense
          fallback={
            <Link href="/portal/login" className="font-semibold text-forest-800 underline-offset-4 hover:underline">
              Sign in
            </Link>
          }
        >
          <SignInLink searchParams={searchParams} />
        </Suspense>
      </p>
    </>
  );
}
