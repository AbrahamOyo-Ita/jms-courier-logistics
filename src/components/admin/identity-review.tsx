"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { reviewIdentityCheck } from "@/server/actions/admin-cases";

export function IdentityDecision({ userId }: { userId: string }) {
  const router = useRouter();
  const [note, setNote] = React.useState("");
  const [pending, start] = React.useTransition();
  const [msg, setMsg] = React.useState("");
  const decide = (decision: "approved" | "rejected") =>
    start(async () => {
      const r = await reviewIdentityCheck({ userId, decision, note: note || undefined });
      setMsg(r.ok ? "Saved." : r.message);
      if (r.ok) router.refresh();
    });
  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium">
        Note to customer (required to reject)
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="e.g. Photo is blurred; retake in good light" className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm" />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => decide("approved")} className="h-10 rounded-xl bg-green-700 px-4 text-sm font-bold text-white disabled:opacity-60">Approve</button>
        <button type="button" disabled={pending} onClick={() => decide("rejected")} className="h-10 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 disabled:opacity-60">Reject</button>
      </div>
      {msg ? <p role="status" className="text-sm">{msg}</p> : null}
    </div>
  );
}
