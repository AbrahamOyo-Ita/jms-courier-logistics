import type { Metadata } from "next";

import { OrganizationDetail } from "@/components/admin/organization-detail";

export const metadata: Metadata = { title: "Courier company application" };

export default function CompanyApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  return <OrganizationDetail kind="company" params={params} />;
}
