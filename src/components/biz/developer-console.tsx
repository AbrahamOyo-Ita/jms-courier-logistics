"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Loader2, Webhook } from "lucide-react";
import { WEBHOOK_EVENTS } from "@/lib/developers/webhook-events";
import {
  createApiKey,
  createEndpoint,
  deleteEndpoint,
  retryDelivery,
  revokeApiKey,
  rotateEndpointSecret,
  sendTestEvent,
  setEndpointActive,
} from "@/server/actions/biz-developers";
import { confirmDialog } from "@/components/ui/confirm-dialog";

type Result = { ok: true; message: string; secret?: string } | { ok: false; message: string };

function useAction() {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [result, setResult] = React.useState<Result | null>(null);
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      const r = await fn();
      setResult(r);
      if (r.ok) router.refresh();
    });
  return { pending, result, run, clear: () => setResult(null) };
}

/** A one-time secret, shown until dismissed. Never stored on the client. */
function SecretReveal({ result, onDone }: { result: Result | null; onDone: () => void }) {
  const [copied, setCopied] = React.useState(false);
  if (!result) return null;
  if (!result.ok || !result.secret)
    return (
      <p role={result.ok ? "status" : "alert"} className={`text-sm ${result.ok ? "text-green-700" : "text-red-700"}`}>
        {result.message}
      </p>
    );
  return (
    <div role="status" className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-amber-900">{result.message}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-white px-3 py-2 font-mono text-xs break-all">{result.secret}</code>
        <button
          type="button"
          onClick={() => void navigator.clipboard.writeText(result.secret!).then(() => setCopied(true))}
          className="inline-flex h-9 items-center gap-1 rounded-lg border bg-white px-3 text-xs font-semibold"
        >
          {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <button type="button" onClick={onDone} className="text-xs font-semibold text-amber-900 underline">
        I have stored it safely
      </button>
    </div>
  );
}

function ModeSelect({ value, onChange, liveAllowed }: { value: "test" | "live"; onChange: (m: "test" | "live") => void; liveAllowed: boolean }) {
  return (
    <div role="radiogroup" aria-label="Mode" className="flex rounded-xl border bg-card p-1">
      {(["test", "live"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          disabled={m === "live" && !liveAllowed}
          onClick={() => onChange(m)}
          className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40 ${value === m ? "bg-blue-700 text-white" : "text-slate-700 dark:text-foreground"}`}
        >
          {m === "test" ? "Test" : "Live"}
        </button>
      ))}
    </div>
  );
}

export function NewKeyForm({ liveAllowed }: { liveAllowed: boolean }) {
  const { pending, result, run, clear } = useAction();
  const [name, setName] = React.useState("");
  const [mode, setMode] = React.useState<"test" | "live">("test");
  return (
    <div className="space-y-3">
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createApiKey({ name, mode }));
          setName("");
        }}
      >
        <label className="min-w-48 flex-1 text-sm font-medium">
          Key name
          <input
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Shopify store"
            className="mt-1 h-10 w-full rounded-xl border bg-background px-3"
          />
        </label>
        <ModeSelect value={mode} onChange={setMode} liveAllowed={liveAllowed} />
        <button disabled={pending} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />} Create key
        </button>
      </form>
      <SecretReveal result={result} onDone={clear} />
    </div>
  );
}

export function RevokeKey({ id, name }: { id: string; name: string }) {
  const { pending, result, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (await confirmDialog({ title: `Revoke "${name}"?`, description: "Requests using it fail immediately.", confirmLabel: "Revoke", danger: true }))
            run(() => revokeApiKey(id));
        }}
        className="h-8 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 disabled:opacity-50"
      >
        Revoke
      </button>
      {result && !result.ok ? <span role="alert" className="text-xs text-red-700">{result.message}</span> : null}
    </span>
  );
}

export function NewEndpointForm({ liveAllowed }: { liveAllowed: boolean }) {
  const { pending, result, run, clear } = useAction();
  const [url, setUrl] = React.useState("");
  const [mode, setMode] = React.useState<"test" | "live">("test");
  const [events, setEvents] = React.useState<string[]>(WEBHOOK_EVENTS.map((e) => e.type));
  return (
    <div className="space-y-3">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createEndpoint({ url: url.trim(), events, mode }));
        }}
      >
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-60 flex-1 text-sm font-medium">
            Endpoint URL (https)
            <input
              type="url"
              required
              pattern="https://.*"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/jms/webhooks"
              className="mt-1 h-10 w-full rounded-xl border bg-background px-3 font-mono text-sm"
            />
          </label>
          <ModeSelect value={mode} onChange={setMode} liveAllowed={liveAllowed} />
        </div>
        <fieldset className="grid gap-1.5 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-medium">Events</legend>
          {WEBHOOK_EVENTS.map((ev) => (
            <label key={ev.type} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-blue-700"
                checked={events.includes(ev.type)}
                onChange={(e) => setEvents((s) => (e.target.checked ? [...s, ev.type] : s.filter((x) => x !== ev.type)))}
              />
              <code className="font-mono text-xs">{ev.type}</code>
            </label>
          ))}
        </fieldset>
        <button
          disabled={pending || !events.length}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Webhook className="size-4" aria-hidden />} Add endpoint
        </button>
      </form>
      <SecretReveal result={result} onDone={clear} />
    </div>
  );
}

export function EndpointActions({ id, active }: { id: string; active: boolean }) {
  const { pending, result, run, clear } = useAction();
  const btn = "h-8 rounded-lg border px-3 text-xs font-semibold disabled:opacity-50";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={pending || !active} onClick={() => run(() => sendTestEvent(id))} className={btn}>
          Send test event
        </button>
        <button type="button" disabled={pending} onClick={() => run(() => setEndpointActive(id, !active))} className={btn}>
          {active ? "Pause" : "Resume"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (await confirmDialog({ title: "Rotate the signing secret?", description: "The old secret stops working at once.", confirmLabel: "Rotate secret" }))
              run(() => rotateEndpointSecret(id));
          }}
          className={btn}
        >
          Rotate secret
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (await confirmDialog({ title: "Delete this endpoint?", description: "Pending deliveries to it stop.", confirmLabel: "Delete", danger: true }))
              run(() => deleteEndpoint(id));
          }}
          className={`${btn} border-red-200 text-red-700`}
        >
          Delete
        </button>
      </div>
      <SecretReveal result={result} onDone={clear} />
    </div>
  );
}

export function RetryDelivery({ id }: { id: string }) {
  const { pending, result, run } = useAction();
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => retryDelivery(id))} className="h-7 rounded-lg border px-2.5 text-xs font-semibold disabled:opacity-50">
        Retry
      </button>
      {result && !result.ok ? <span role="alert" className="text-xs text-red-700">{result.message}</span> : null}
    </span>
  );
}
