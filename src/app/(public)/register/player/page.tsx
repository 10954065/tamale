import type { Metadata } from "next";
import { Suspense } from "react";
import { ParticipantFormLoader } from "@/components/registration/participant-form-loader";
import { AsideCard, Checklist, FormSkeleton, PrivacyAside, RegistrationShell } from "@/components/registration/registration-page";

export const metadata: Metadata = {
  title: "Register as a player",
  description: "Players register under an approved team. The team manager confirms each player before the organisers review the application.",
};

export default function RegisterPlayerPage({ searchParams }: PageProps<"/register/player">) {
  return (
    <RegistrationShell
      eyebrow="Registration · Players"
      title="Register as a player"
      description="Choose your team, add your details and a passport-style photo. Your team manager confirms you, then the organisers review the application."
      aside={
        <>
          <AsideCard title="You will need">
            <Checklist
              items={[
                "Your team (it must already be approved)",
                "Your jersey number and playing position",
                "Your date of birth, as on your identification",
                "A passport-style photo",
                "An emergency contact",
              ]}
            />
          </AsideCard>
          <AsideCard title="Team managers">
            <p>Registering your players yourself? Choose “A player on my team”. Those registrations skip the confirmation step.</p>
          </AsideCard>
          <PrivacyAside />
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <ParticipantFormLoader kind="PLAYER" searchParams={searchParams} />
      </Suspense>
    </RegistrationShell>
  );
}
