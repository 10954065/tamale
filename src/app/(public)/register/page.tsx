import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight, BadgeCheck, ClipboardList, IdCard, Megaphone, ShieldCheck, UserPlus, Users } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { SectionHeading } from "@/components/public/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateLong } from "@/lib/format";
import { cn } from "@/lib/utils";
import { getSiteBranding, registrationWindow, registrationWindowMessage, type RegistrationWindow } from "@/lib/tournament";

export const metadata: Metadata = {
  title: "Registration",
  description: "Register a team, players, coaches and officials for the tournament.",
};

const PATHWAYS = [
  {
    href: "/register/team",
    icon: Users,
    title: "Register a team",
    body: "For team managers. Enter the team and its category. Once it is approved, add players, coaches and bench officials from your roster.",
  },
  {
    href: "/register/player",
    icon: UserPlus,
    title: "Register as a player",
    body: "Choose your approved team and add a passport-style photo. Your team manager confirms you, then the organisers review.",
  },
  {
    href: "/register/coach",
    icon: ClipboardList,
    title: "Register as a coach",
    body: "Head and assistant coaches register under their approved team, with any coaching licence or certificate.",
  },
  {
    href: "/register/official",
    icon: Megaphone,
    title: "Officials, medical & media",
    body: "Referees, technical delegates, team doctors and physios, media, staff and VIP guests apply here for accreditation.",
  },
] as const;

const STEPS = [
  { icon: UserPlus, title: "Create your account", body: "Sign up with your email address and a strong password." },
  { icon: ClipboardList, title: "Complete your details", body: "Add personal details, team affiliation and a photograph." },
  { icon: ShieldCheck, title: "Organiser review", body: "The committee checks eligibility and approves or requests changes." },
  { icon: IdCard, title: "Collect accreditation", body: "Approved participants receive a QR-verified tournament badge." },
];

const STATUS: Record<RegistrationWindow, { label: string; tone: string }> = {
  OPEN: { label: "Registration open", tone: "bg-success text-white" },
  NOT_OPEN: { label: "Opens soon", tone: "bg-gold-500 text-forest-950" },
  CLOSED: { label: "Registration closed", tone: "bg-charcoal-700 text-cream" },
  NOT_CONFIGURED: { label: "Dates to be announced", tone: "bg-sand-400 text-forest-950" },
};

async function WindowStatus() {
  await connection();
  const branding = await getSiteBranding();
  const state = registrationWindow(branding.registrationOpensAt, branding.registrationClosesAt, new Date());
  const status = STATUS[state];
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className={cn("rounded-full px-4 py-1.5 font-display text-sm font-bold uppercase tracking-wider", status.tone)}>{status.label}</span>
      <p className="text-cream/80">{registrationWindowMessage(state, branding.registrationOpensAt, branding.registrationClosesAt, formatDateLong)}</p>
    </div>
  );
}

function Pathways() {
  return (
    <div className="mt-8 grid gap-4 md:grid-cols-2">
      {PATHWAYS.map((pathway) => {
        const Icon = pathway.icon;
        return (
          <Link
            key={pathway.href}
            href={pathway.href}
            className="group flex gap-5 rounded-xl border border-sand-400/70 bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-forest-300 hover:shadow-lg hover:shadow-forest-900/10 focus-visible:ring-2 focus-visible:ring-gold-500"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-forest-800 text-gold-400">
              <Icon className="size-6" aria-hidden />
            </span>
            <div>
              <h3 className="flex items-center gap-2 font-display text-xl font-extrabold uppercase text-forest-950">
                {pathway.title}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </h3>
              <p className="mt-1.5 text-sm text-charcoal-500">{pathway.body}</p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function RegisterPage() {
  return (
    <>
      <PageHero
        eyebrow="Teams · Players · Officials"
        title="Registration"
        description="Everyone who takes part, on court or off it, registers through this platform and is approved before accreditation."
      >
        <Suspense fallback={<Skeleton className="h-8 w-64 bg-cream/10" />}>
          <WindowStatus />
        </Suspense>
      </PageHero>

      <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:px-6">
        <section aria-labelledby="pathways-heading">
          <SectionHeading id="pathways-heading" eyebrow="Choose your route" title="Who are you registering as?" />
          <Pathways />
        </section>

        <section aria-labelledby="steps-heading">
          <SectionHeading id="steps-heading" eyebrow="How it works" title="Four steps to the court" />
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="relative rounded-xl border border-sand-400/70 bg-cream-50 p-6">
                  <span className="font-display text-5xl font-extrabold text-gold-500/40" aria-hidden>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Icon className="absolute right-5 top-6 size-6 text-forest-700" aria-hidden />
                  <h3 className="mt-2 font-display text-lg font-extrabold uppercase text-forest-950">{step.title}</h3>
                  <p className="mt-1 text-sm text-charcoal-500">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-sand-400/70 bg-white p-8">
          <div className="flex items-start gap-4">
            <BadgeCheck className="mt-1 size-8 shrink-0 text-forest-700" aria-hidden />
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-forest-950">Already registered?</h2>
              <p className="mt-1 text-charcoal-500">Sign in to the participant portal to follow your application or update your details.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/registration/status"
              className="rounded-md border border-forest-800 px-5 py-2.5 font-display font-bold uppercase tracking-wide text-forest-900 hover:bg-forest-50"
            >
              Check status
            </Link>
            <Link href="/portal/login" className="rounded-md bg-forest-800 px-5 py-2.5 font-display font-bold uppercase tracking-wide text-cream hover:bg-forest-700">
              Sign in
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
