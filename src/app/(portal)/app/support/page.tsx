import type { Metadata } from "next";
import { SupportIndex } from "@/components/cases/support-pages";

export const metadata: Metadata = { title: "Support" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tracking?: string; buyShip?: string; claim?: string }> }) {
  const q = await searchParams;
  return <SupportIndex basePath="/app" prefill={{ trackingId: q.tracking, buyShipId: q.buyShip, claimId: q.claim }} />;
}
