import type { Metadata } from "next";
import Link from "next/link";
import { Code2 } from "lucide-react";

import { BizPage, NoAccess, NoBusiness, Panel } from "@/components/biz/biz-shell";
import { EndpointActions, NewEndpointForm, NewKeyForm, RetryDelivery, RevokeKey } from "@/components/biz/developer-console";
import { API_BASE_URL, RATE_LIMIT_PER_MINUTE } from "@/lib/developers/openapi";
import { adminDb } from "@/server/db";
import { endpointPublicId } from "@/server/api/keys";
import { getMerchantContext } from "@/server/merchant/context";

export const metadata: Metadata = { title: "Developers" };

const when = (s: string | null) =>
  s ? new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Never";

function ModeTag({ mode }: { mode: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${mode === "live" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"}`}>
      {mode}
    </span>
  );
}

function StatusCode({ code }: { code: number | null }) {
  if (code === null) return <span className="font-mono text-xs text-muted-foreground">—</span>;
  const tone = code < 300 ? "text-green-700" : code < 500 ? "text-amber-700" : "text-red-700";
  return <span className={`font-mono text-xs font-semibold ${tone}`}>{code}</span>;
}

export default async function Page() {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  if (!ctx.can("manage_api")) return <NoAccess what="API keys and webhooks" />;
  const liveAllowed = ctx.org.status === "approved";
  const db = adminDb();
  const org = ctx.org.id;
  const [{ data: keys }, { data: endpoints }, { data: deliveries }, { data: logs }] = await Promise.all([
    db.from("api_keys").select("id,name,mode,prefix,created_at,last_used_at,revoked_at").eq("organization_id", org).order("created_at", { ascending: false }),
    db
      .from("webhook_endpoints")
      .select("id,url,events,mode,is_active,created_at")
      .eq("organization_id", org)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    db
      .from("webhook_deliveries")
      .select("id,endpoint_id,event_type,mode,status,attempts,last_status,last_error,next_attempt_at,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("api_request_logs")
      .select("id,mode,method,path,status,duration_ms,request_id,error_code,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const endpointUrl = new Map((endpoints ?? []).map((e) => [e.id as string, e.url as string]));

  return (
    <BizPage
      icon={Code2}
      eyebrow="API"
      title="Developers"
      description={`Connect your store or system to JMS. Test keys use a sandbox that never books real shipments. Each key can make ${RATE_LIMIT_PER_MINUTE} requests a minute.`}
      actions={
        <Link href="/business/developers/reference" className="inline-flex h-10 items-center rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-slate-50">
          API reference
        </Link>
      }
    >
      {!liveAllowed ? (
        <p role="status" className="rounded-2xl border bg-card p-4 text-sm">
          Live keys and live webhooks open once JMS approves your business account. Test mode works now.
        </p>
      ) : null}
      <Panel title="API keys" description={`Send the key as a Bearer token to ${API_BASE_URL}. We store only a hash, so a lost key must be replaced.`}>
        <NewKeyForm liveAllowed={liveAllowed} />
        {keys?.length ? (
          <ul className="mt-5 divide-y border-t">
            {keys.map((k) => (
              <li key={k.id} className={`flex flex-wrap items-center gap-3 py-3 text-sm ${k.revoked_at ? "opacity-60" : ""}`}>
                <span className="font-semibold">{k.name}</span>
                <ModeTag mode={k.mode} />
                <code className="font-mono text-xs text-muted-foreground">{k.prefix}…</code>
                <span className="text-xs text-muted-foreground">Last used {when(k.last_used_at)}</span>
                <span className="ml-auto">
                  {k.revoked_at ? <span className="text-xs font-semibold">Revoked {when(k.revoked_at)}</span> : <RevokeKey id={k.id} name={k.name} />}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">No keys yet. Start with a test key.</p>
        )}
      </Panel>

      <Panel
        title="Webhook endpoints"
        description="We POST signed JSON to your URL when a shipment changes. Verify the X-JMS-Signature header with your endpoint's secret. Failed deliveries retry with backoff for about two days."
      >
        <NewEndpointForm liveAllowed={liveAllowed} />
        {endpoints?.length ? (
          <ul className="mt-5 divide-y border-t">
            {endpoints.map((e) => (
              <li key={e.id} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <code className="min-w-0 truncate font-mono text-xs font-semibold">{e.url}</code>
                  <ModeTag mode={e.mode} />
                  {!e.is_active ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 uppercase">Paused</span> : null}
                  <code className="ml-auto font-mono text-[11px] text-muted-foreground">{endpointPublicId(e.id)}</code>
                </div>
                <p className="text-xs text-muted-foreground">{(e.events as string[]).join(" · ")}</p>
                <EndpointActions id={e.id} active={e.is_active} />
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>

      <Panel title="Event log" description="The last 50 webhook deliveries.">
        {deliveries?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                  <th scope="col" className="py-2 font-semibold">Event</th>
                  <th scope="col" className="py-2 font-semibold">Endpoint</th>
                  <th scope="col" className="py-2 font-semibold">Status</th>
                  <th scope="col" className="py-2 font-semibold">Attempts</th>
                  <th scope="col" className="py-2 font-semibold">Created</th>
                  <th scope="col" className="py-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id} className="border-b align-top last:border-0">
                    <td className="py-2.5">
                      <code className="font-mono text-xs">{d.event_type}</code> <ModeTag mode={d.mode} />
                    </td>
                    <td className="max-w-56 truncate py-2.5 font-mono text-xs text-muted-foreground">{endpointUrl.get(d.endpoint_id) ?? "Deleted endpoint"}</td>
                    <td className="py-2.5">
                      <span className="text-xs font-semibold capitalize">{d.status}</span> <StatusCode code={d.last_status} />
                      {d.last_error ? <p className="max-w-56 truncate text-xs text-red-700" title={d.last_error}>{d.last_error}</p> : null}
                      {d.status === "pending" && d.attempts > 0 ? <p className="text-xs text-muted-foreground">Next try {when(d.next_attempt_at)}</p> : null}
                    </td>
                    <td className="py-2.5 font-mono text-xs">{d.attempts}</td>
                    <td className="py-2.5 text-xs text-muted-foreground">{when(d.created_at)}</td>
                    <td className="py-2.5 text-right">{d.status !== "succeeded" && endpointUrl.has(d.endpoint_id) ? <RetryDelivery id={d.id} /> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No deliveries yet. Add an endpoint and send a test event.</p>
        )}
      </Panel>

      <Panel title="Request log" description="The last 50 API requests made with your keys. Bodies are not stored.">
        {logs?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground uppercase">
                  <th scope="col" className="py-2 font-semibold">Request</th>
                  <th scope="col" className="py-2 font-semibold">Status</th>
                  <th scope="col" className="py-2 font-semibold">Time</th>
                  <th scope="col" className="py-2 font-semibold">Request ID</th>
                  <th scope="col" className="py-2 font-semibold">When</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b last:border-0">
                    <td className="py-2">
                      <code className="font-mono text-xs">
                        <b>{l.method}</b> {l.path}
                      </code>{" "}
                      <ModeTag mode={l.mode} />
                    </td>
                    <td className="py-2">
                      <StatusCode code={l.status} /> {l.error_code ? <span className="font-mono text-xs text-muted-foreground">{l.error_code}</span> : null}
                    </td>
                    <td className="py-2 font-mono text-xs">{l.duration_ms} ms</td>
                    <td className="py-2 font-mono text-[11px] text-muted-foreground">{l.request_id}</td>
                    <td className="py-2 text-xs text-muted-foreground">{when(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No requests yet.</p>
        )}
      </Panel>
    </BizPage>
  );
}
