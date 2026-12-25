import type { Metadata } from "next";
import { Suspense } from "react";
import { ParticipantFormLoader } from "@/components/registration/participant-form-loader";
import { AsideCard, Checklist, FormSkeleton, PrivacyAside, RegistrationShell } from "@/components/registration/registration-page";

export const metadata: Metadata = {
  title: "Officials, medical and media",
  description: "Referees, table officials, team medical staff, media, volunteers and guests apply here for accreditation.",
};

export default function RegisterOfficialPage({ searchParams }: PageProps<"/register/official">) {
  return (
    <RegistrationShell
      eyebrow="Registration · Officials"
      title="Officials, medical & media"
      description="Referees, table officials, team medical staff, media representatives, volunteers and guests apply here. The questions change with the role you choose."
      aside={
        <>
          <AsideCard title="Choose your role">
            <Checklist
              items={[
                "Bench officials (team manager, doctor, physiotherapist) choose their team",
                "Referees give their grade",
                "Media give their media house",
                "Staff, guests and committee members say what they do",
              ]}
            />
          </AsideCard>
          <AsideCard title="Coaches">
            <p>Head and assistant coaches use the coach form instead.</p>
          </AsideCard>
          <PrivacyAside />
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <ParticipantFormLoader kind="OFFICIAL" searchParams={searchParams} />
      </Suspense>
    </RegistrationShell>
  );
}
