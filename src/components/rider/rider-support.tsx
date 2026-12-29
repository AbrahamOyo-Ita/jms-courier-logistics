"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquareText, PhoneCall } from "lucide-react";
import { openRiderSupport, replyRiderSupport } from "@/server/actions/phase6";
import { SelectField } from "@/components/ui/form-fields";

type Ticket = { id: string; subject: string; status: string; description: string; created_at: string };
type Reply = { id: string; body: string; author_id: string; created_at: string };

export function RiderSupport({
  shipmentId,
  ticket,
  replies,
  userId,
}: {
  shipmentId: string;
  ticket: Ticket | null;
  replies: Reply[];
  userId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  React.useEffect(() => {
    if (!ticket) return;
    const timer = window.setInterval(() => router.refresh(), 20_000);
    return () => clearInterval(timer);
  }, [router, ticket]);
  async function open(form: FormData) {
    setBusy(true);
    setMessage("");
    const result = await openRiderSupport(
      shipmentId,
      String(form.get("kind")) as "chat" | "call",
      String(form.get("message")),
    );
    setBusy(false);
    setMessage(result.ok ? "Support request sent." : result.message);
    if (result.ok) router.refresh();
  }
  async function reply(form: FormData) {
    if (!ticket) return;
    setBusy(true);
    setMessage("");
    const result = await replyRiderSupport(ticket.id, String(form.get("body")));
    setBusy(false);
    setMessage(result.ok ? "Message sent." : result.message);
    if (result.ok) router.refresh();
  }
  return (
    <section className="rounded-[24px] border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <MessageSquareText className="size-5 text-blue-700 dark:text-highlight" />
        <h3 className="font-display text-lg font-bold">Support</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Ask dispatch for help or request a callback without exposing personal phone numbers.
      </p>
      {ticket ? (
        <div className="mt-5">
          <p className="text-xs font-semibold text-blue-700 dark:text-highlight uppercase">
            {ticket.subject} · {ticket.status.replaceAll("_", " ")}
          </p>
          <div className="mt-3 max-h-80 space-y-3 overflow-y-auto rounded-2xl bg-muted/40 p-4">
            <p className="max-w-[85%] rounded-xl bg-blue-700 p-3 text-sm text-white">{ticket.description}</p>
            {replies.map((reply) => (
              <p
                key={reply.id}
                className={`max-w-[85%] rounded-xl p-3 text-sm ${reply.author_id === userId ? "bg-blue-700 text-white" : "ml-auto border bg-card"}`}
              >
                {reply.body}
              </p>
            ))}
          </div>
          {ticket.status !== "closed" ? (
            <form action={reply} className="mt-3 flex gap-2">
              <input
                name="body"
                required
                maxLength={2000}
                placeholder="Write a message"
                className="h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm"
              />
              <button
                disabled={busy}
                className="h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                Send
              </button>
            </form>
          ) : null}
        </div>
      ) : (
        <form action={open} className="mt-5 space-y-3">
          <label className="block text-sm font-medium">
            What do you need?
            <SelectField name="kind" className="mt-1 h-11 w-full rounded-xl border bg-background px-3">
              <option value="chat">Chat with support</option>
              <option value="call">Request a callback</option>
            </SelectField>
          </label>
          <label className="block text-sm font-medium">
            Message
            <textarea
              name="message"
              required
              minLength={3}
              maxLength={2000}
              className="mt-1 min-h-24 w-full rounded-xl border bg-background p-3"
            />
          </label>
          <button
            disabled={busy}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            <PhoneCall className="size-4" />
            Send request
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
