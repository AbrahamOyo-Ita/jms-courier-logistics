import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { SelectField } from "@/components/ui/form-fields";

import { Showcase } from "./showcase";

export const metadata: Metadata = { title: "Component library", robots: { index: false, follow: false } };

/** Dev-only component showcase. Enable on staging with ENABLE_DEV_UI=true. */
export default async function DevUiPage() {
  await connection(); // ENABLE_DEV_UI is read at request time, not build time
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEV_UI !== "true") notFound();
  return (
    <>
      <Showcase />
      {/* Options rendered on the server: React streams long lists in lazy chunks. */}
      <div className="mx-auto max-w-md px-4 pb-14">
        <SelectField name="long" aria-label="Long server list">
          {Array.from({ length: 300 }, (_, i) => (
            <option key={i} value={`city-${i + 1}`}>
              Sample city {i + 1} · demo option
            </option>
          ))}
        </SelectField>
      </div>
    </>
  );
}
