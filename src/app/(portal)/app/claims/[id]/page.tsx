import type { Metadata } from "next";
import { ClaimDetail } from "@/components/cases/claims-pages";

export const metadata: Metadata = { title: "Claim" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ upload?: string }> }) {
  const [{ id }, { upload }] = await Promise.all([params, searchParams]);
  return <ClaimDetail basePath="/app" id={id} uploadFailed={upload === "failed"} />;
}
