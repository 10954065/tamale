import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { KeyRound, Search, ShieldCheck } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { StatusLookupForm } from "@/components/public/status-lookup-form";

export const metadata: Metadata = {
  title: "Registration status",
  description: "Check the status of a team, player, coach or official registration using its reference.",
};

const LINK_CLASS = "font-semibold text-forest-800 underline-offset-4 hover:underline";

function HelpItem({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-forest-800 text-gold-400">{icon}</span>
      <div>
        <p className="font-semibold text-forest-950">{title}</p>
        <p className="mt-0.5 text-sm text-charcoal-500">{children}</p>
      </div>
    </li>
  );
}

export default function RegistrationStatusPage() {
  return (
    <>
      <PageHero
        eyebrow="Registration"
        title="Check your status"
        description="Enter your registration reference and the email address given on the registration to see where it stands."
      />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:py-16">
        <StatusLookupForm />
        <aside aria-labelledby="status-help-heading" className="lg:pt-2">
          <h2 id="status-help-heading" className="font-display text-lg font-extrabold uppercase text-forest-950">
            Good to know
          </h2>
          <ul className="mt-5 space-y-5">
            <HelpItem icon={<Search className="size-4" aria-hidden />} title="Where is my reference?">
              It is shown when a registration is submitted and in the confirmation email. Team managers can also find each
              member&apos;s reference on the roster.
            </HelpItem>
            <HelpItem icon={<KeyRound className="size-4" aria-hidden />} title="Have an account?">
              <Link href="/portal/login?callbackUrl=%2Fportal%2Fregistrations" className={LINK_CLASS}>
                Sign in
              </Link>{" "}
              to see every registration you submitted, with documents and notes from the organisers.
            </HelpItem>
            <HelpItem icon={<ShieldCheck className="size-4" aria-hidden />} title="Your privacy">
              This page shows only the type and status of a registration, never names, contact details or documents. Read the{" "}
              <Link href="/privacy" className={LINK_CLASS}>
                privacy notice
              </Link>
              .
            </HelpItem>
          </ul>
        </aside>
      </div>
    </>
  );
}
