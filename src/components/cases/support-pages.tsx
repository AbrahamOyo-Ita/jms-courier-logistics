import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, LifeBuoy, Mail, MessageCircle, Phone } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { TicketForm, ReplyForm } from "@/components/cases/ticket-forms";
import { whatsappHref } from "@/lib/contact/whatsapp";
import { ticketCategoryLabel, ticketRef } from "@/lib/support/cases";
import { caseOwner } from "@/server/cases/scope";
import { getContact } from "@/server/content/settings";
import { adminDb } from "@/server/db";

type Base = "/app" | "/biz";
const STATUS: Record<string, { label: string; tone: string }> = {
  open: { label: "With JMS", tone: "bg-blue-50 text-blue-800" },
  waiting_customer: { label: "Waiting for you", tone: "bg-amber-50 text-amber-900" },
  resolved: { label: "Resolved", tone: "bg-green-50 text-green-800" },
  closed: { label: "Closed", tone: "bg-slate-100 text-slate-700" },
};
export function TicketStatus({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, tone: "bg-muted" };
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.tone}`}>{s.label}</span>;
}

async function Channels({ whatsappText }: { whatsappText: string }) {
  const { phone, email, whatsapp } = await getContact();
  const wa = whatsappHref(whatsappText, whatsapp);
  const card = "flex h-full items-center gap-3 rounded-2xl border p-4 hover:bg-slate-50 dark:hover:bg-slate-900";
  return (
    <ul className="grid gap-3 sm:grid-cols-3">
      <li>
        {wa ? (
          <a href={wa} target="_blank" rel="noreferrer" className={card}>
            <MessageCircle className="size-5 text-green-700" aria-hidden />
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">WhatsApp</span>
              <span className="block truncate text-sm font-semibold">{whatsapp}</span>
            </span>
          </a>
        ) : (
          <div className={`${card} cursor-default hover:bg-transparent`}>
            <MessageCircle className="size-5 text-muted-foreground" aria-hidden />
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">WhatsApp</span>
              <span className="block truncate text-sm font-semibold">Not available yet</span>
            </span>
          </div>
        )}
      </li>
      <li>
        <a href={`tel:${phone.replace(/\s/g, "")}`} className={card}>
          <Phone className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">Call us</span>
            <span className="block truncate text-sm font-semibold">{phone}</span>
          </span>
        </a>
      </li>
      <li>
        <a href={`mailto:${email}`} className={card}>
          <Mail className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
          <span className="min-w-0">
            <span className="block text-xs text-muted-foreground">Email</span>
            <span className="block truncate text-sm font-semibold">{email}</span>
          </span>
        </a>
      </li>
    </ul>
  );
}

export async function SupportIndex({
  basePath,
  prefill,
}: {
  basePath: Base;
  prefill?: { trackingId?: string; buyShipId?: string; claimId?: string };
}) {
  const owner = await caseOwner(basePath);
  const tickets = owner
    ? ((
        await adminDb()
          .from("support_tickets")
          .select("id,subject,status,category,updated_at")
          .eq("customer_user_id", owner.userId)
          .order("updated_at", { ascending: false })
          .limit(30)
      ).data ?? [])
    : [];
  let defaults: { subject?: string; category?: string; trackingId?: string; buyShipId?: string } = {
    trackingId: prefill?.trackingId,
  };
  if (owner && prefill?.buyShipId) {
    const { data } = await adminDb()
      .from("buy_ship_requests")
      .select("id,reference")
      .eq("id", prefill.buyShipId)
      .eq("user_id", owner.userId)
      .maybeSingle();
    if (data) defaults = { subject: `Buy & Ship ${data.reference}`, category: "buy_and_ship", buyShipId: data.id };
  }
  if (owner && prefill?.claimId) {
    const { data } = await adminDb()
      .from("claims")
      .select("id,shipments(tracking_id)")
      .eq("id", prefill.claimId)
      .eq("claimant_user_id", owner.userId)
      .maybeSingle();
    const tracking = (data?.shipments as unknown as { tracking_id: string } | null)?.tracking_id;
    if (data)
      defaults = {
        subject: `Question about my claim on ${tracking ?? "a shipment"}`,
        category: "payments",
        trackingId: tracking,
      };
  }
  return (
    <BizPage
      icon={LifeBuoy}
      eyebrow="Support"
      title="How can we help?"
      description="Send a request and the JMS support team replies here and by email. For urgent delivery problems, call or message us."
    >
      <Panel>
        <Channels whatsappText="Hello JMS, I need help with " />
        <Link
          href="/support"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-highlight"
        >
          <BookOpen className="size-4" aria-hidden /> Browse the help centre
        </Link>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,1fr)]">
        <Panel title="New request" id="new-request">
          {owner ? (
            <TicketForm basePath={basePath} defaults={defaults} />
          ) : (
            <p className="text-sm text-muted-foreground">Sign in to send a request.</p>
          )}
        </Panel>
        <Panel title="Your requests">
          {tickets.length ? (
            <ul className="divide-y">
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link href={`${basePath}/support/${t.id}`} className="block py-3 text-sm hover:bg-slate-50/60">
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">{ticketRef(t.id)}</span>
                      <span className="ml-auto">
                        <TicketStatus status={t.status} />
                      </span>
                    </span>
                    <span className="mt-1 block font-medium">{t.subject}</span>
                    <span className="text-xs text-muted-foreground">
                      {ticketCategoryLabel(t.category)} · updated {new Date(t.updated_at).toLocaleDateString("en-GB")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No requests yet. Ones you send show here with their status.</p>
          )}
        </Panel>
      </div>
    </BizPage>
  );
}

export async function TicketDetail({ basePath, id }: { basePath: Base; id: string }) {
  const owner = await caseOwner(basePath);
  if (!owner || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = adminDb();
  const { data: t } = await db
    .from("support_tickets")
    .select("id,subject,description,status,category,created_at,shipments(tracking_id)")
    .eq("id", id)
    .eq("customer_user_id", owner.userId)
    .maybeSingle();
  if (!t) notFound();
  const { data: replies } = await db
    .from("support_replies")
    .select("id,author_id,body,created_at")
    .eq("ticket_id", t.id)
    .eq("visibility", "customer")
    .order("created_at");
  const ref = ticketRef(t.id);
  const tracking = (t.shipments as unknown as { tracking_id: string } | null)?.tracking_id;
  const messages = [
    { id: "first", mine: true, body: t.description, at: t.created_at },
    ...(replies ?? []).map((r) => ({ id: r.id, mine: r.author_id === owner.userId, body: r.body, at: r.created_at })),
  ];
  const wa = whatsappHref(`Hello JMS, about my support request ${ref}${tracking ? ` (${tracking})` : ""}: `);
  return (
    <BizPage
      icon={LifeBuoy}
      eyebrow={`Request ${ref}`}
      title={t.subject}
      description={`${ticketCategoryLabel(t.category)}${tracking ? ` · ${tracking}` : ""}`}
    >
      <Link
        href={`${basePath}/support`}
        className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight"
      >
        <ArrowLeft className="size-4" aria-hidden /> Support
      </Link>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,1fr)]">
        <Panel title="Conversation">
          <ol className="space-y-3">
            {messages.map((m) => (
              <li key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${m.mine ? "rounded-br-md bg-blue-700 text-white" : "rounded-bl-md bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"}`}
                >
                  <p className="text-[11px] font-semibold opacity-80">
                    {m.mine ? "You" : "JMS support"} ·{" "}
                    {new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                  <p className="mt-1 leading-6 whitespace-pre-wrap">{m.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5 border-t pt-5">
            {t.status === "closed" ? (
              <p className="text-sm text-muted-foreground">
                This request is closed. Send a new one if you still need help.
              </p>
            ) : (
              <ReplyForm ticketId={t.id} />
            )}
          </div>
        </Panel>
        <Panel title="Status">
          <TicketStatus status={t.status} />
          <p className="mt-3 text-sm text-muted-foreground">
            Opened {new Date(t.created_at).toLocaleDateString("en-GB", { dateStyle: "long" })}. Quote{" "}
            <span className="font-mono">{ref}</span> if you contact us another way.
          </p>
          {wa ? (
            <a
              href={wa}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-green-700 px-4 text-sm font-bold text-white"
            >
              <MessageCircle className="size-4" aria-hidden /> Continue on WhatsApp
            </a>
          ) : null}
        </Panel>
      </div>
    </BizPage>
  );
}
