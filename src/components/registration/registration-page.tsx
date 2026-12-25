import Link from "next/link";
import type { ReactNode } from "react";
import { CalendarClock, KeyRound, LockKeyhole, ShieldCheck, UserPlus } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { FormGate } from "@/services/registrations/options";

const BUTTON = {
  primary: "rounded-md bg-forest-800 px-5 py-2.5 font-display font-bold uppercase tracking-wide text-cream hover:bg-forest-700",
  secondary: "rounded-md border border-forest-800 px-5 py-2.5 font-display font-bold uppercase tracking-wide text-forest-900 hover:bg-forest-50",
} as const;

export function RegistrationShell({
  eyebrow,
  title,
  description,
  aside,
  children,
}: {
  eyebrow: string;
  title: string;
  description: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} description={description} />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-16">
        <div className="min-w-0">{children}</div>
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">{aside}</aside>
      </div>
    </>
  );
}

export function AsideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-sand-400/70 bg-cream-50 p-5">
      <h2 className="font-display text-lg font-extrabold uppercase text-forest-950">{title}</h2>
      <div className="mt-3 text-sm text-charcoal-700">{children}</div>
    </section>
  );
}

export function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-1.5 size-1.5 shrink-0 rotate-45 bg-gold-600" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function PrivacyAside() {
  return (
    <AsideCard title="Your privacy">
      <p className="flex gap-2">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden />
        <span>
          Identification numbers, dates of birth, phone numbers and emergency contacts are seen only by the registration committee. They are
          never published or printed on badges. Read the{" "}
          <Link href="/privacy" className="font-semibold text-forest-800 underline underline-offset-4">
            privacy notice
          </Link>
          .
        </span>
      </p>
    </AsideCard>
  );
}

export function Notice({
  icon,
  title,
  children,
  actions,
  tone = "neutral",
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
  tone?: "neutral" | "attention";
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border p-6 sm:p-8",
        tone === "attention" ? "border-warning/40 bg-warning/8" : "border-sand-400/70 bg-white",
      )}
    >
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-400" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-extrabold uppercase text-forest-950">{title}</h2>
          <div className="mt-2 text-charcoal-700">{children}</div>
          {actions ? <div className="mt-5 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
      </div>
    </section>
  );
}

/** What to show instead of the form when the visitor cannot register right now. */
export function GateView({ gate, callbackPath }: { gate: Exclude<FormGate, { state: "READY" }>; callbackPath: string }) {
  const callback = encodeURIComponent(callbackPath);
  switch (gate.state) {
    case "NO_EDITION":
      return (
        <Notice icon={<CalendarClock className="size-6" />} title="Registration is not set up yet">
          The organisers have not opened a tournament edition for registration. Please check back soon.
        </Notice>
      );
    case "CLOSED":
      return (
        <Notice
          icon={<CalendarClock className="size-6" />}
          title={gate.window.state === "NOT_OPEN" ? "Registration opens soon" : "Registration is closed"}
          actions={
            <Link href="/registration/status" className={BUTTON.secondary}>
              Check a registration
            </Link>
          }
        >
          {gate.window.message}
        </Notice>
      );
    case "PASSWORD_CHANGE":
      return (
        <Notice
          icon={<KeyRound className="size-6" />}
          title="Change your temporary password first"
          tone="attention"
          actions={
            <Link href="/portal/change-password" className={BUTTON.primary}>
              Change password
            </Link>
          }
        >
          Your account is using a temporary password. Choose your own password, then come back to register.
        </Notice>
      );
    case "SIGNED_OUT":
      return (
        <Notice
          icon={<LockKeyhole className="size-6" />}
          title="Sign in to register"
          actions={
            <>
              <Link href={`/portal/signup?callbackUrl=${callback}`} className={cn(BUTTON.primary, "inline-flex items-center gap-2")}>
                <UserPlus className="size-4" aria-hidden /> Create an account
              </Link>
              <Link href={`/portal/login?callbackUrl=${callback}`} className={BUTTON.secondary}>
                Sign in
              </Link>
            </>
          }
        >
          Registrations are linked to an account so you can follow the review, answer requests for corrections and download your accreditation.
          It takes a minute to create one.
        </Notice>
      );
  }
}

export function FormSkeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      {[0, 1, 2].map((index) => (
        <div key={index} className="space-y-4 rounded-2xl border border-sand-300 bg-white p-7">
          <Skeleton className="h-7 w-56" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
          </div>
          <Skeleton className="h-11" />
        </div>
      ))}
    </div>
  );
}
