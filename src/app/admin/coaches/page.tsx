import type { Metadata } from "next";
import { RegistrationListPage } from "@/components/admin/registrations/registration-list";

export const metadata: Metadata = { title: "Coaches" };

export default function AdminCoachesPage({ searchParams }: PageProps<"/admin/coaches">) {
  return (
    <RegistrationListPage
      basePath="/admin/coaches"
      presetKind="COACH"
      title="Coaches"
      description="Head and assistant coach registrations. Each team may have one head coach."
      searchParams={searchParams}
    />
  );
}
