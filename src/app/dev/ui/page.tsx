import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { Showcase } from "./showcase";

export const metadata: Metadata = { title: "Component library", robots: { index: false, follow: false } };

/** Dev-only component showcase. Enable on staging with ENABLE_DEV_UI=true. */
export default async function DevUiPage() {
  await connection(); // ENABLE_DEV_UI is read at request time, not build time
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEV_UI !== "true") notFound();
  return <Showcase />;
}
