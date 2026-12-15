"use client";

import * as React from "react";
import Link from "next/link";
import { Scanner } from "@/components/ui/scanner";

export function RiderScanLookup({ jobs }: { jobs: { id: string; trackingId: string }[] }) {
  const [value, setValue] = React.useState("");
  const found = jobs.find((job) => value.toUpperCase().includes(job.trackingId));
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <p className="text-xs font-bold tracking-wider text-[#efc273] uppercase">Rider scanner</p>
        <h2 className="mt-2 font-display text-3xl font-bold">Find an assigned parcel</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">Scan the label to open its pickup or delivery steps.</p>
      </header>
      <div className="rounded-[24px] border bg-card p-5">
        <Scanner onScan={(result) => setValue(result.text)} />
        <label className="mt-4 block text-sm font-medium">
          Or enter a tracking ID
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="mt-1 h-11 w-full rounded-xl border bg-background px-3 font-mono text-sm uppercase"
          />
        </label>
        {found ? (
          <Link
            href={`/rider/deliver/${found.id}`}
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
          >
            Open {found.trackingId}
          </Link>
        ) : value ? (
          <p className="mt-4 text-sm text-amber-800">This parcel is not in your assigned jobs.</p>
        ) : null}
      </div>
    </div>
  );
}
