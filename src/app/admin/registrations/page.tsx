import type { Metadata } from "next";
import { RegistrationListPage } from "@/components/admin/registrations/registration-list";

export const metadata: Metadata = { title: "Registrations" };

export default function AdminRegistrationsPage({ searchParams }: PageProps<"/admin/registrations">) {
  return (
    <RegistrationListPage
      basePath="/admin/registrations"
      title="Registrations"
      description="Every team and participant application in this edition. Open one to review documents, duplicates and history, and to decide."
      searchParams={searchParams}
    />
  );
}
