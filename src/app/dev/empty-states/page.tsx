import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { EmptyStatesGallery } from "./showcase";

export const metadata: Metadata = {
  title: "Empty states gallery",
  robots: { index: false, follow: false },
};

/** Dev-only visual inventory. Enable on staging with ENABLE_DEV_EMPTY_STATES=true. */
export default async function EmptyStatesPage() {
  await connection();
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEV_EMPTY_STATES !== "true") notFound();
  return <EmptyStatesGallery />;
}
