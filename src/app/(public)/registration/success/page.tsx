import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { CircleCheckBig, ClipboardList, Search, UserPlus } from "lucide-react";
import { StatusBadge } from "@/components/portal/portal-ui";
import { PageHero } from "@/components/public/page-hero";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { firstParam } from "@/lib/search-params";
import { REGISTRATION_KIND_LABEL, REGISTRATION_STATUS } from "@/lib/status-labels";
import { getSubmissionSummary, type SubmissionSummary } from "@/services/registrations/summary";

export const metadata: Metadata = { title: "Registration received", robots: { index: false } };

const BUTTON = {
  primary: "inline-flex items-center gap-2 rounded-md bg-forest-800 px-5 py-2.5 font-display font-bold uppercase tracking-wide text-cream hover:bg-forest-700",
  secondary:
    "inline-flex items-center gap-2 rounded-md border border-forest-800 px-5 py-2.5 font-display font-bold uppercase tracking-wide text-forest-900 hover:bg-forest-50",
} as const;

function NextSteps({ summary }: { summary: SubmissionSummary }) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      <Link href="/portal/registrations" className={BUTTON.primary}>
        <ClipboardList className="size-4" aria-hidden /> Follow it in the portal
      </Link>
      {summary.kind === "TEAM" && summary.teamId ? (
        <Link href={`/portal/roster?team=${summary.teamId}`} className={BUTTON.secondary}>
          Team roster
        </Link>
      ) : (
        <Link href="/register" className={BUTTON.secondary}>
          <UserPlus className="size-4" aria-hidden /> Register someone else
        </Link>
      )}
    </div>
  );
}

async function Confirmation({ searchParams }: { searchParams: PageProps<"/registration/success">["searchParams"] }) {
  const params = await searchParams;
  const reference = (firstParam(params.reference) ?? "").toUpperCase();
  const updated = firstParam(params.updated) === "1";
  const user = await getCurrentUser();
  const summary = user ? await getSubmissionSummary(user, reference) : null;

  if (!summary) {
    return (
      <section className="rounded-2xl border border-sand-400/70 bg-white p-6 sm:p-8">
        <h2 className="font-display text-2xl font-extrabold uppercase text-forest-950">Thank you</h2>
        <p className="mt-2 text-charcoal-700">
          If you have just submitted a registration, sign in to the portal to see its reference and follow the review.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/portal/registrations" className={BUTTON.primary}>
            Open the portal
          </Link>
          <Link href="/registration/status" className={BUTTON.secondary}>
            <Search className="size-4" aria-hidden /> Check a status
          </Link>
        </div>
      </section>
    );
  }

  const meta = REGISTRATION_STATUS[summary.status];
  const kindLabel = REGISTRATION_KIND_LABEL[summary.kind].toLowerCase();
  return (
    <section className="relative overflow-hidden rounded-2xl border border-sand-400/70 bg-white p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <CircleCheckBig className="mt-1 size-9 shrink-0 text-success" aria-hidden />
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-extrabold uppercase text-forest-950">
            {updated ? "Corrections received" : `${REGISTRATION_KIND_LABEL[summary.kind]} registration received`}
          </h2>
          <p className="mt-1 text-charcoal-700">
            {summary.subject}
            {summary.teamName ? ` · ${summary.teamName}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 rounded-xl bg-cream-50 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">Your reference</p>
          <p className="mt-1 select-all font-mono text-2xl font-bold tracking-wide text-forest-900">{summary.reference}</p>
        </div>
        <div className="sm:justify-self-end">
          <StatusBadge meta={meta} />
        </div>
      </div>

      <p className="mt-5 text-charcoal-700">{meta.guidance}</p>
      <p className="mt-2 text-sm text-charcoal-500">
        Keep the reference. You can use it with your email address on the{" "}
        <Link href="/registration/status" className="font-semibold text-forest-800 underline-offset-4 hover:underline">
          status page
        </Link>
        , and we will notify you about this {kindLabel}{" "}
        registration by email and in the portal.
      </p>
      <NextSteps summary={summary} />
    </section>
  );
}

export default function RegistrationSuccessPage({ searchParams }: PageProps<"/registration/success">) {
  return (
    <>
      <PageHero eyebrow="Registration" title="Application received" />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
        <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" />}>
          <Confirmation searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
