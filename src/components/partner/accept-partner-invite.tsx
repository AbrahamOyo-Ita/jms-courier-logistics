"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { acceptPartnerInvite } from "@/server/actions/phase6";

export function AcceptPartnerInvite({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  async function accept() {
    setBusy(true);
    const result = await acceptPartnerInvite(token);
    if (result.ok) {
      await getSupabaseBrowserClient().auth.refreshSession();
      router.push("/partner");
      router.refresh();
      return;
    }
    setBusy(false);
    setMessage(result.message);
  }
  return (
    <div className="mt-6">
      <button
        onClick={() => void accept()}
        disabled={busy}
        className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? "Joining…" : "Accept invitation"}
      </button>
      {message && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
