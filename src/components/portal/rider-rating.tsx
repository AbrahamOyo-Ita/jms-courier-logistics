"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { rateRiderDelivery } from "@/server/actions/phase6";

export function RiderRating({ jobId, existing }: { jobId: string; existing: number | null }) {
  const [rating, setRating] = React.useState(existing ?? 0);
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState(existing !== null);
  const [message, setMessage] = React.useState("");
  async function submit(form: FormData) {
    if (!rating) return;
    setBusy(true);
    const result = await rateRiderDelivery(jobId, rating, String(form.get("comment") ?? ""));
    setBusy(false);
    setMessage(result.ok ? "Thank you for rating your rider." : result.message);
    if (result.ok) setSaved(true);
  }
  return (
    <section className="rounded-[24px] border bg-card p-6">
      <h3 className="font-display text-lg font-bold">Rate your rider</h3>
      {saved ? (
        <p className="mt-3 text-sm text-muted-foreground">You rated this delivery {rating} out of 5 stars.</p>
      ) : (
        <form action={submit} className="mt-4 space-y-3">
          <div className="flex gap-1" role="group" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                type="button"
                key={value}
                onClick={() => setRating(value)}
                aria-label={`${value} star${value === 1 ? "" : "s"}`}
                aria-pressed={rating === value}
                className="rounded-lg p-1 text-[#c68a2e] focus-visible:ring-2"
              >
                <Star className="size-7" fill={value <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <textarea
            name="comment"
            maxLength={1000}
            placeholder="Optional feedback"
            className="min-h-20 w-full rounded-xl border bg-background p-3 text-sm"
          />
          <button
            disabled={busy || !rating}
            className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            Submit rating
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
