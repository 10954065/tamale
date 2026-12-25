import type { Metadata } from "next";
import { Suspense } from "react";
import { ListChecks } from "lucide-react";
import { AsideCard, Checklist, FormSkeleton, GateView, Notice, PrivacyAside, RegistrationShell } from "@/components/registration/registration-page";
import { TeamRegistrationForm } from "@/components/registration/team-form";
import { formatPhone } from "@/lib/phone";
import { listCategoryOptions, resolveFormGate } from "@/services/registrations/options";

export const metadata: Metadata = {
  title: "Register a team",
  description: "Enter a team for the tournament. The team manager registers the team, then adds players and officials once it is approved.",
};

async function TeamFormLoader() {
  const gate = await resolveFormGate("TEAM");
  if (gate.state !== "READY") return <GateView gate={gate} callbackPath="/register/team" />;
  const categories = await listCategoryOptions(gate.edition);
  if (categories.length === 0) {
    return (
      <Notice icon={<ListChecks className="size-6" />} title="Categories are not open yet">
        The organisers have not published the competition categories. Please check back soon.
      </Notice>
    );
  }
  return (
    <TeamRegistrationForm
      categories={categories}
      account={{ name: gate.user.name, email: gate.user.email, phone: formatPhone(gate.user.phone) }}
    />
  );
}

export default function RegisterTeamPage() {
  return (
    <RegistrationShell
      eyebrow="Registration · Teams"
      title="Register a team"
      description="For team managers. Enter the team here; once the organisers approve it you can add your players, coaches and bench officials."
      aside={
        <>
          <AsideCard title="Before you start">
            <Checklist
              items={[
                "The team name and the category you are entering",
                "The team manager's phone number and email",
                "A team logo or crest (optional)",
                "An affiliation or endorsement letter (optional)",
              ]}
            />
          </AsideCard>
          <AsideCard title="What happens next">
            <p>
              The registration committee reviews the entry. You are notified when it is approved, or if anything needs correcting. After approval
              the roster page lets you add players and officials.
            </p>
          </AsideCard>
          <PrivacyAside />
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <TeamFormLoader />
      </Suspense>
    </RegistrationShell>
  );
}
