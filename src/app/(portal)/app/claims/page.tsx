import type { Metadata } from "next";
import { ClaimsIndex } from "@/components/cases/claims-pages";

export const metadata: Metadata = { title: "Claims" };

export default function Page() {
  return <ClaimsIndex basePath="/app" />;
}
