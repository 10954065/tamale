import type { Metadata } from "next";
import { Suspense } from "react";
import { ParticipantFormLoader } from "@/components/registration/participant-form-loader";
import { AsideCard, Checklist, FormSkeleton, PrivacyAside, RegistrationShell } from "@/components/registration/registration-page";

export const metadata: Metadata = {
  title: "Register as a coach",
  description: "Head and assistant coaches register under their approved team and provide their coaching credentials.",
};

export default function RegisterCoachPage({ searchParams }: PageProps<"/register/coach">) {
  return (
    <RegistrationShell
      eyebrow="Registration · Coaches"
      title="Register as a coach"
      description="Head and assistant coaches register under their team. Add your coaching level and any certificate, then the organisers review the application."
      aside={
        <>
          <AsideCard title="You will need">
            <Checklist
              items={[
                "Your team (it must already be approved)",
                "Your coaching role and level",
                "A phone number the organisers can reach",
                "A passport-style photo",
                "A coaching certificate (optional)",
              ]}
            />
          </AsideCard>
          <AsideCard title="Bench limits">
            <p>Each team has one head coach and a limited number of bench officials, as set in the tournament regulations.</p>
          </AsideCard>
          <PrivacyAside />
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <ParticipantFormLoader kind="COACH" searchParams={searchParams} />
      </Suspense>
    </RegistrationShell>
  );
}
