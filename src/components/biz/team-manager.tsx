"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail, Trash2, UserPlus } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { MERCHANT_PERMISSIONS, PERMISSION_META, type MerchantPermission } from "@/lib/merchant/permissions";
import {
  acceptTeamInvite,
  inviteTeamMember,
  removeTeamMember,
  revokeTeamInvite,
  updateMemberPermissions,
} from "@/server/actions/biz-team";
import { confirmDialog } from "@/components/ui/confirm-dialog";

type Result = { ok: boolean; message: string };

function useAction() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [result, setResult] = React.useState<Result | null>(null);
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setResult(r);
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });
  return { pending, result, run };
}

function Feedback({ result }: { result: Result | null }) {
  if (!result) return null;
  return (
    <p role={result.ok ? "status" : "alert"} className={`text-sm ${result.ok ? "text-green-700" : "text-red-700"}`}>
      {result.message}
    </p>
  );
}

function PermissionPicker({
  value,
  onChange,
  name,
  disabled,
}: {
  value: MerchantPermission[];
  onChange: (v: MerchantPermission[]) => void;
  name: string;
  disabled?: boolean;
}) {
  return (
    <fieldset className="grid gap-2 sm:grid-cols-2" disabled={disabled}>
      <legend className="sr-only">Permissions</legend>
      {MERCHANT_PERMISSIONS.map((p) => (
        <label key={p} className="flex cursor-pointer gap-3 rounded-xl border p-3 text-sm has-[:checked]:border-blue-600 has-[:checked]:bg-blue-50/60">
          <input
            type="checkbox"
            name={name}
            className="mt-0.5 size-4 accent-blue-700"
            checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          <span>
            <span className="block font-semibold">{PERMISSION_META[p].label}</span>
            <span className="block text-xs text-muted-foreground">{PERMISSION_META[p].description}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function InviteForm() {
  const { pending, result, run } = useAction();
  const [email, setEmail] = React.useState("");
  const [perms, setPerms] = React.useState<MerchantPermission[]>(["create_shipments"]);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => inviteTeamMember({ email: email.trim(), permissions: perms }), () => setEmail(""));
      }}
    >
      <label className="block text-sm font-medium">
        Email address
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          className="mt-1 h-11 w-full rounded-xl border bg-background px-3"
        />
      </label>
      <PermissionPicker name="invite-permissions" value={perms} onChange={setPerms} />
      <button disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} Send invitation
      </button>
      <Feedback result={result} />
    </form>
  );
}

export function MemberRow({
  userId,
  name,
  email,
  role,
  permissions,
  isSelf,
  canManage,
}: {
  userId: string;
  name: string;
  email: string;
  role: "merchant_owner" | "merchant_staff";
  permissions: MerchantPermission[];
  isSelf: boolean;
  canManage: boolean;
}) {
  const { pending, result, run } = useAction();
  const [perms, setPerms] = React.useState(permissions);
  const [open, setOpen] = React.useState(false);
  const editable = canManage && role === "merchant_staff" && !isSelf;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-blue-50 font-bold text-blue-800" aria-hidden>
          {(name || email || "?").slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="font-semibold">
            {name || email} {isSelf ? <span className="text-xs font-normal text-muted-foreground">(you)</span> : null}
          </p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {role === "merchant_owner" ? (
            <span className="rounded-full bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white">Owner · full access</span>
          ) : permissions.length ? (
            permissions.map((p) => (
              <span key={p} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                {PERMISSION_META[p].label}
              </span>
            ))
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">View shipments only</span>
          )}
          {editable ? (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="ml-1 h-8 rounded-lg border px-3 text-xs font-semibold">
              {open ? "Close" : "Edit"}
            </button>
          ) : null}
        </div>
      </div>
      {open && editable ? (
        <div className="mt-4 space-y-3 rounded-2xl border bg-slate-50/60 p-4">
          <PermissionPicker name={`perm-${userId}`} value={perms} onChange={setPerms} disabled={pending} />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => updateMemberPermissions({ userId, permissions: perms }))}
              className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              Save permissions
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={async () => {
                if (await confirmDialog({ title: `Remove ${name || email}?`, description: "They lose access immediately.", confirmLabel: "Remove", danger: true }))
                  run(() => removeTeamMember(userId));
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 disabled:opacity-50"
            >
              <Trash2 className="size-4" aria-hidden /> Remove
            </button>
          </div>
          <Feedback result={result} />
        </div>
      ) : null}
    </li>
  );
}

export function InviteRow({ id, email, permissions, expiresAt }: { id: string; email: string; permissions: MerchantPermission[]; expiresAt: string }) {
  const { pending, result, run } = useAction();
  return (
    <li className="flex flex-wrap items-center gap-3 py-3 text-sm">
      <Mail className="size-4 text-muted-foreground" aria-hidden />
      <span className="font-medium">{email}</span>
      <span className="text-xs text-muted-foreground">
        {permissions.length ? permissions.map((p) => PERMISSION_META[p].label).join(", ") : "View only"} · expires{" "}
        {new Date(expiresAt).toLocaleDateString("en-GB")}
      </span>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => revokeTeamInvite(id))}
        className="ml-auto h-8 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50"
      >
        Revoke
      </button>
      <Feedback result={result} />
    </li>
  );
}

export function AcceptTeamInvite({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  async function accept() {
    setBusy(true);
    const result = await acceptTeamInvite(token);
    if (result.ok) {
      await getSupabaseBrowserClient().auth.refreshSession();
      router.push("/biz");
      router.refresh();
      return;
    }
    setBusy(false);
    setMessage(result.message);
  }
  return (
    <div className="mt-6">
      <button onClick={() => void accept()} disabled={busy} className="h-11 rounded-xl bg-blue-700 px-5 text-sm font-bold text-white disabled:opacity-50">
        {busy ? "Joining…" : "Accept invitation"}
      </button>
      {message ? (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
