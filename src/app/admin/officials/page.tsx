import type { Metadata } from "next";
import { RegistrationListPage } from "@/components/admin/registrations/registration-list";

export const metadata: Metadata = { title: "Officials" };

export default function AdminOfficialsPage({ searchParams }: PageProps<"/admin/officials">) {
  return (
    <RegistrationListPage
      basePath="/admin/officials"
      presetKind="OFFICIAL"
      title="Officials"
      description="Referees, technical officials, team bench officials, media, VIPs, staff and organising committee members."
      searchParams={searchParams}
    />
  );
}
