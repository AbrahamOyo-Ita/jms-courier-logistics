"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { TICKET_CATEGORIES } from "@/lib/support/cases";
import { createCustomerTicket, replyToTicket } from "@/server/actions/customer-cases";
import { SelectField } from "@/components/ui/form-fields";

const control =
  "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15";

export function TicketForm({
  basePath,
  defaults,
}: {
  basePath: string;
  defaults?: { subject?: string; category?: string; trackingId?: string; buyShipId?: string };
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState("");
  const [form, setForm] = React.useState({
    subject: defaults?.subject ?? "",
    category: defaults?.category ?? "tracking",
    trackingId: defaults?.trackingId ?? "",
    description: "",
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const r = await createCustomerTicket({ ...form, buyShipId: defaults?.buyShipId });
          if (!r.ok) return setError(r.message);
          router.push(`${basePath}/support/${r.id}`);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Topic
          <SelectField value={form.category} onChange={set("category")} className={control}>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </SelectField>
        </label>
        <label className="block text-sm font-medium">
          Tracking ID (optional)
          <input value={form.trackingId} onChange={set("trackingId")} placeholder="JMS-NG-GH-000125" className={`${control} font-mono uppercase`} />
        </label>
      </div>
      <label className="block text-sm font-medium">
        Subject
        <input required minLength={3} maxLength={200} value={form.subject} onChange={set("subject")} className={control} />
      </label>
      <label className="block text-sm font-medium">
        How can we help?
        <textarea
          required
          minLength={10}
          maxLength={5000}
          rows={5}
          value={form.description}
          onChange={set("description")}
          className="mt-1 w-full rounded-xl border bg-background p-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15"
        />
      </label>
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <button disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} Send request
      </button>
    </form>
  );
}

export function ReplyForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [body, setBody] = React.useState("");
  const [error, setError] = React.useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const r = await replyToTicket({ ticketId, body });
          if (!r.ok) return setError(r.message);
          setBody("");
          router.refresh();
        });
      }}
    >
      <label className="block text-sm font-medium">
        Your reply
        <textarea
          required
          maxLength={5000}
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className="mt-1 w-full rounded-xl border bg-background p-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button disabled={pending || !body.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} Send reply
      </button>
    </form>
  );
}
