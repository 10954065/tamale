import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/account/account-forms";
import { AuthHeading, AuthNotice, FormSkeleton } from "@/components/account/auth-heading";
import { getCurrentUser } from "@/lib/auth/session";
import { safeCallbackPath } from "@/lib/safe-redirect";
import { firstParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Sign in" };

const NOTICES: Record<string, string> = {
  reset: "Your password has been reset. Sign in with your new password.",
  changed: "Your password was changed. Please sign in again.",
  created: "Your account was created. Please sign in to continue.",
};

function noticeFor(params: Record<string, string | string[] | undefined>): string | null {
  for (const [key, message] of Object.entries(NOTICES)) {
    if (firstParam(params[key]) === "1") return message;
  }
  // Auth.js sends errors from its own routes here (e.g. ?error=Configuration).
  if (firstParam(params.error)) return "We could not sign you in. Please try again.";
  return null;
}

async function LoginContent({ searchParams }: { searchParams: PageProps<"/portal/login">["searchParams"] }) {
  const params = await searchParams;
  const callbackUrl = safeCallbackPath(firstParam(params.callbackUrl), "/portal");
  if (await getCurrentUser()) redirect(callbackUrl);
  const notice = noticeFor(params);
  return (
    <>
      {notice ? <AuthNotice>{notice}</AuthNotice> : null}
      <LoginForm callbackUrl={callbackUrl} />
    </>
  );
}

function SignupLink({ callbackUrl }: { callbackUrl: string | null }) {
  return (
    <Link
      href={callbackUrl ? `/portal/signup?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/portal/signup"}
      className="font-semibold text-forest-800 underline-offset-4 hover:underline"
    >
      Create an account
    </Link>
  );
}

/** Keeps a registration form's return address when a new visitor switches to sign-up. */
async function SignupLinkWithCallback({ searchParams }: { searchParams: PageProps<"/portal/login">["searchParams"] }) {
  const requested = firstParam((await searchParams).callbackUrl);
  return <SignupLink callbackUrl={requested ? safeCallbackPath(requested, "/portal") : null} />;
}

export default function LoginPage({ searchParams }: PageProps<"/portal/login">) {
  return (
    <>
      <AuthHeading eyebrow="Participant portal" title="Sign in">
        For team managers, players, coaches, officials and tournament staff.
      </AuthHeading>
      <Suspense fallback={<FormSkeleton />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
      <p className="mt-8 border-t border-sand-300 pt-6 text-sm text-charcoal-500">
        New to the portal?{" "}
        <Suspense fallback={<SignupLink callbackUrl={null} />}>
          <SignupLinkWithCallback searchParams={searchParams} />
        </Suspense>{" "}
        to register a team or yourself.
      </p>
    </>
  );
}
