import "server-only";

import { unstable_cache } from "next/cache";
import seed from "@/lib/customs/hs-codes.json";
import type { HsCode } from "@/lib/customs/hs";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

/** The seeded hs_codes table (small and static), cached for an hour. Bundled seed offline. */
export const getHsCodes = unstable_cache(
  async (): Promise<HsCode[]> => {
    if (!adminConfigured()) return seed;
    const { data, error } = await adminDb().from("hs_codes").select("code,description,keywords").order("code");
    return error || !data?.length ? seed : data;
  },
  ["hs-codes"],
  { revalidate: 3600 },
);
