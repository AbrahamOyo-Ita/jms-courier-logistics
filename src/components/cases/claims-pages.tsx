import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Plus, ShieldCheck } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { AddEvidence, ClaimForm } from "@/components/cases/claim-forms";
import { formatMoney } from "@/lib/pricing/engine";
import { CLAIM_BUCKET, CLAIM_KINDS, CLAIM_STATUS_LABEL } from "@/lib/support/cases";
import { caseOwner, claimableShipments } from "@/server/cases/scope";
import { adminDb } from "@/server/db";

type Base = "/app" | "/biz";
const money = (minor: number | null, currency: string | null) =>
  minor !== null && currency ? formatMoney(Number(minor), currency as "NGN" | "GHS") : "—";
const kindLabel = (k: string) => CLAIM_KINDS.find((x) => x.value === k)?.label ?? k;

export function ClaimStatus({ status }: { status: string }) {
  const tone: Record<string, string> = {
    open: "bg-blue-50 text-blue-800",
    investigating: "bg-amber-50 text-amber-900",
    approved: "bg-green-50 text-green-800",
    paid: "bg-green-100 text-green-900",
    denied: "bg-slate-100 text-slate-700",
  };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone[status] ?? "bg-muted"}`}>{CLAIM_STATUS_LABEL[status] ?? status}</span>;
}

const STEPS = [
  { title: "File within the policy window", body: "Tell us what happened and attach photos of the item and packaging." },
  { title: "We investigate", body: "Our claims team checks tracking, hub photos and proof of delivery, and may ask for more." },
  { title: "Decision and payout", body: "Approved claims are paid back to your original payment or to your JMS wallet." },
];

async function ownClaims(userId: string) {
  const { data } = await adminDb()
    .from("claims")
    .select("id,kind,status,claimed_amount_minor,approved_amount_minor,currency,created_at,shipments(tracking_id)")
    .eq("claimant_user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data ?? []).map((c) => ({ ...c, tracking: (c.shipments as unknown as { tracking_id: string } | null)?.tracking_id ?? "" }));
}

export async function ClaimsIndex({ basePath }: { basePath: Base }) {
  const owner = await caseOwner(basePath);
  const claims = owner ? await ownClaims(owner.userId) : [];
  return (
    <BizPage
      icon={ShieldCheck}
      eyebrow="Claims"
      title="Claims"
      description="Report a damaged, lost or delayed shipment and follow the decision. Every claim is reviewed by the JMS claims team."
      actions={
        owner ? (
          <Link href={`${basePath}/claims/new`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-gold-500 px-5 text-sm font-bold text-navy-950">
            <Plus className="size-4" aria-hidden /> File a claim
          </Link>
        ) : null
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,1fr)]">
        <Panel title="Your claims">
          {claims.length ? (
            <ul className="divide-y">
              {claims.map((c) => (
                <li key={c.id}>
                  <Link href={`${basePath}/claims/${c.id}`} className="flex flex-wrap items-center gap-3 py-3 text-sm hover:bg-slate-50/60">
                    <span className="font-mono font-semibold">{c.tracking}</span>
                    <span className="text-muted-foreground">{kindLabel(c.kind)}</span>
                    <span className="ml-auto font-mono">{money(c.approved_amount_minor ?? c.claimed_amount_minor, c.currency)}</span>
                    <ClaimStatus status={c.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No claims. We hope it stays that way.</p>
          )}
        </Panel>
        <Panel title="How claims work">
          <ol className="space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-3 text-sm">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{i + 1}</span>
                <span>
                  <span className="block font-semibold">{s.title}</span>
                  <span className="text-muted-foreground">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/legal/claims-policy" className="mt-4 inline-block text-sm font-semibold text-blue-700 dark:text-highlight underline">
            Read the claims policy
          </Link>
        </Panel>
      </div>
    </BizPage>
  );
}

export async function NewClaim({ basePath, shipmentId }: { basePath: Base; shipmentId?: string }) {
  const owner = await caseOwner(basePath);
  const shipments = owner ? await claimableShipments(owner) : [];
  return (
    <BizPage icon={ShieldCheck} eyebrow="Claims" title="File a claim" description="Takes about three minutes. Photos of the item and the packaging help us decide faster.">
      <Link href={`${basePath}/claims`} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" aria-hidden /> Claims
      </Link>
      <Panel className="mx-auto max-w-3xl">
        {owner ? <ClaimForm shipments={shipments} basePath={basePath} preselect={shipmentId} /> : <p className="text-sm text-muted-foreground">Sign in to file a claim.</p>}
      </Panel>
    </BizPage>
  );
}

export async function ClaimDetail({ basePath, id, uploadFailed }: { basePath: Base; id: string; uploadFailed?: boolean }) {
  const owner = await caseOwner(basePath);
  if (!owner || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminDb();
  const { data: c } = await db
    .from("claims")
    .select("id,kind,status,description,claimed_amount_minor,approved_amount_minor,currency,decision_note,created_at,decided_at,shipments(tracking_id)")
    .eq("id", id)
    .eq("claimant_user_id", owner.userId)
    .maybeSingle();
  if (!c) notFound();
  const { data: evidence } = await db.from("claim_evidence").select("id,storage_path,content_type,created_at").eq("claim_id", c.id).order("created_at");
  const files = await Promise.all(
    (evidence ?? []).map(async (e) => ({
      ...e,
      url: (await db.storage.from(CLAIM_BUCKET).createSignedUrl(e.storage_path, 600)).data?.signedUrl ?? null,
    })),
  );
  const tracking = (c.shipments as unknown as { tracking_id: string } | null)?.tracking_id ?? "";
  const open = ["open", "investigating"].includes(c.status);
  return (
    <BizPage icon={ShieldCheck} eyebrow={`Claim · ${tracking}`} title={`${kindLabel(c.kind)} shipment claim`} description={`Filed ${new Date(c.created_at).toLocaleDateString("en-GB", { dateStyle: "long" })}.`}>
      <Link href={`${basePath}/claims`} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" aria-hidden /> Claims
      </Link>
      {uploadFailed ? (
        <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          Your claim was filed, but some files didn’t upload. Add them again below.
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <div className="space-y-4">
          <Panel title="What you told us">
            <p className="text-sm leading-6 whitespace-pre-wrap">{c.description}</p>
          </Panel>
          <Panel title={`Evidence (${files.length})`}>
            {files.length ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {files.map((f) => (
                  <li key={f.id}>
                    {f.url && f.content_type.startsWith("image/") ? (
                      <a href={f.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border">
                        {/* Signed, short-lived private URL: next/image can't optimise it. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.url} alt="Claim evidence photo" className="aspect-square w-full object-cover" />
                      </a>
                    ) : (
                      <a href={f.url ?? "#"} target="_blank" rel="noreferrer" className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border text-xs">
                        <FileText className="size-6 text-blue-700 dark:text-highlight" aria-hidden /> PDF document
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No files yet.</p>
            )}
            {open ? (
              <div className="mt-5 border-t pt-5">
                <AddEvidence claimId={c.id} remaining={10 - files.length} />
              </div>
            ) : null}
          </Panel>
        </div>
        <Panel title="Status">
          <div className="space-y-4 text-sm">
            <ClaimStatus status={c.status} />
            <dl className="grid gap-3">
              <div>
                <dt className="text-muted-foreground">Claimed</dt>
                <dd className="font-mono font-semibold">{money(c.claimed_amount_minor, c.currency)}</dd>
              </div>
              {c.approved_amount_minor !== null ? (
                <div>
                  <dt className="text-muted-foreground">Approved</dt>
                  <dd className="font-mono font-semibold text-green-700">{money(c.approved_amount_minor, c.currency)}</dd>
                </div>
              ) : null}
              {c.decision_note ? (
                <div>
                  <dt className="text-muted-foreground">Note from JMS</dt>
                  <dd className="whitespace-pre-wrap">{c.decision_note}</dd>
                </div>
              ) : null}
            </dl>
            <Link href={`${basePath}/support?claim=${c.id}`} className="inline-flex text-sm font-semibold text-blue-700 dark:text-highlight underline">
              Ask about this claim
            </Link>
          </div>
        </Panel>
      </div>
    </BizPage>
  );
}
