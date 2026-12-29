"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { MailPlus } from "lucide-react";
import { invitePartnerStaff } from "@/server/actions/phase6";

export function PartnerInviteForm() {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  async function send(form: FormData) {
    setBusy(true);
    setMessage("");
    const result = await invitePartnerStaff(String(form.get("email")));
    setBusy(false);
    setMessage(result.ok ? "Invitation sent. The link expires in seven days." : result.message);
    if (result.ok) router.refresh();
  }
  return (
    <form action={send} className="rounded-[24px] border bg-card p-5">
      <div className="flex items-center gap-2">
        <MailPlus className="size-5 text-blue-700 dark:text-highlight" />
        <h3 className="font-display text-lg font-bold">Invite a team member</h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        They must sign in with this email and accept the invitation before gaining access.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-52 flex-1 text-sm font-medium">
          Email address
          <input type="email" name="email" required className="mt-1 h-11 w-full rounded-xl border bg-background px-3" />
        </label>
        <button
          disabled={busy}
          className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? "Sending…" : "Send invite"}
        </button>
      </div>
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
    </form>
  );
}
