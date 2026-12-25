import type { Metadata } from "next";
import { RegistrationListPage } from "@/components/admin/registrations/registration-list";

export const metadata: Metadata = { title: "Players" };

export default function AdminPlayersPage({ searchParams }: PageProps<"/admin/players">) {
  return (
    <RegistrationListPage
      basePath="/admin/players"
      presetKind="PLAYER"
      title="Players"
      description="Player registrations across all teams. Possible duplicates and documents waiting to be checked are flagged on each row."
      searchParams={searchParams}
    />
  );
}
