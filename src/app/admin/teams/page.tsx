import type { Metadata } from "next";
import { RegistrationListPage } from "@/components/admin/registrations/registration-list";

export const metadata: Metadata = { title: "Teams" };

export default function AdminTeamsPage({ searchParams }: PageProps<"/admin/teams">) {
  return (
    <RegistrationListPage
      basePath="/admin/teams"
      presetKind="TEAM"
      title="Teams"
      description="Team entries for this edition, with their review status. Approving a team lets its manager add players and officials."
      searchParams={searchParams}
    />
  );
}
