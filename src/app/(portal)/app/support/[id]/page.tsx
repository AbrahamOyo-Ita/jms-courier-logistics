import type { Metadata } from "next";
import { TicketDetail } from "@/components/cases/support-pages";

export const metadata: Metadata = { title: "Support request" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TicketDetail basePath="/app" id={(await params).id} />;
}
