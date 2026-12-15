import type { Metadata } from "next";

import { OrganizationDetail } from "@/components/admin/organization-detail";

export const metadata: Metadata = { title: "Business verification" };

export default function BusinessVerificationPage({ params }: { params: Promise<{ id: string }> }) {
  return <OrganizationDetail kind="business" params={params} />;
}
