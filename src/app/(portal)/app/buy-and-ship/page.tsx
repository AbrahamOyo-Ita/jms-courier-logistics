import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShoppingBag } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { BuyShipChip } from "@/components/buyship/status";
import { formatMoney } from "@/lib/pricing/engine";
import { adminConfigured } from "@/server/auth/availability";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";

export const metadata: Metadata = { title: "Buy & Ship" };

const HOW = [
  ["Send the links", "Paste product links from any online store, with size, colour and quantity."],
  ["Get a quote", "JMS quotes the item cost, our service fee, shipping and an estimate of duties."],
  ["Pay once", "Pay by card, bank or JMS wallet. We buy the items for you."],
  ["We ship it home", "Items come to our hub, are checked and shipped to your door with tracking."],
] as const;

export default async function Page() {
  const session = await getPortalSession();
  const requests =
    session.kind === "user" && adminConfigured()
      ? ((
          await adminDb()
            .from("buy_ship_requests")
            .select("id,reference,status,total_minor,currency,created_at,buy_ship_items(description)")
            .eq("user_id", session.user.id)
            .order("created_at", { ascending: false })
            .limit(50)
        ).data ?? [])
      : [];
  return (
    <BizPage
      icon={ShoppingBag}
      eyebrow="Buy & Ship"
      title="Shop abroad, delivered home"
      description="We buy from overseas stores for you, receive the items at our hub and ship them to you with full tracking."
      actions={
        <Link href="/app/buy-and-ship/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-gold-500 px-5 text-sm font-bold text-navy-950">
          <Plus className="size-4" aria-hidden /> New request
        </Link>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,1fr)]">
        <Panel title="Your requests">
          {requests.length ? (
            <ul className="divide-y">
              {requests.map((r) => {
                const items = (r.buy_ship_items as { description: string }[]) ?? [];
                return (
                  <li key={r.id}>
                    <Link href={`/app/buy-and-ship/${r.id}`} className="flex flex-wrap items-center gap-3 py-3 text-sm hover:bg-slate-50/60">
                      <span className="font-mono font-semibold">{r.reference}</span>
                      <span className="min-w-0 flex-1 truncate text-muted-foreground">
                        {items[0]?.description ?? ""}
                        {items.length > 1 ? ` +${items.length - 1} more` : ""}
                      </span>
                      <span className="font-mono">{r.total_minor ? formatMoney(Number(r.total_minor), r.currency) : "Awaiting quote"}</span>
                      <BuyShipChip status={r.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-6 text-center">
              <ShoppingBag className="mx-auto size-8 text-blue-700 dark:text-highlight" aria-hidden />
              <p className="mt-3 font-semibold">No requests yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Found something abroad? Send us the link and we’ll quote it.</p>
              <Link href="/app/buy-and-ship/new" className="mt-4 inline-flex h-10 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white">
                Start a request
              </Link>
            </div>
          )}
        </Panel>
        <Panel title="How it works">
          <ol className="space-y-4">
            {HOW.map(([title, body], i) => (
              <li key={title} className="flex gap-3 text-sm">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">{i + 1}</span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-muted-foreground">{body}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/services/buy-and-ship" className="mt-4 inline-block text-sm font-semibold text-blue-700 dark:text-highlight underline">
            Buy & Ship details and limits
          </Link>
        </Panel>
      </div>
    </BizPage>
  );
}
