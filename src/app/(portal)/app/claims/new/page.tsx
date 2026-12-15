import type { Metadata } from "next";
import { NewClaim } from "@/components/cases/claims-pages";

export const metadata: Metadata = { title: "File a claim" };

export default async function Page({ searchParams }: { searchParams: Promise<{ shipment?: string }> }) {
  return <NewClaim basePath="/app" shipmentId={(await searchParams).shipment} />;
}
