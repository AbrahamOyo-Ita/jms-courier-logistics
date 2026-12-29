import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { BuyShipRequestForm } from "@/components/buyship/request-form";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/pricing/engine";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { getNetwork } from "@/server/network/repository";

export const metadata: Metadata = { title: "New Buy & Ship request" };

export default async function Page() {
  const [net, fees] = await Promise.all([
    getNetwork(),
    adminConfigured() ? adminDb().from("buy_ship_fee_rules").select("*").order("currency") : Promise.resolve({ data: [] }),
  ]);
  const cities = net.cities
    .filter((c) => c.countryCode === "NG" || c.countryCode === "GH")
    .map((c) => ({ id: c.id, name: c.name, countryCode: c.countryCode }))
    .sort((a, b) => a.countryCode.localeCompare(b.countryCode) || a.name.localeCompare(b.name));
  const confirmed = (fees.data ?? []).filter((f) => !f.is_placeholder);
  return (
    <BizPage icon={ShoppingBag} eyebrow="Buy & Ship" title="New request" description="Tell us what to buy and where to deliver it. We reply with a full quote before you pay anything.">
      <Link href="/app/buy-and-ship" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" aria-hidden /> Buy & Ship
      </Link>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(260px,1fr)]">
        <Panel>
          <BuyShipRequestForm cities={cities} />
        </Panel>
        <Panel title="What's in the quote">
          <ul className="space-y-3 text-sm">
            <li><strong>Item cost</strong>: the store price, tax and delivery to our hub, converted at the rate on the day.</li>
            <li>
              <strong>Service fee</strong>:{" "}
              {confirmed.length ? (
                confirmed.map((f) => (
                  <span key={f.currency} className="block">
                    {f.currency}: {(f.percent_bps / 100).toFixed(f.percent_bps % 100 ? 2 : 0)}% of item cost, minimum {formatMoney(Number(f.min_fee_minor), f.currency)}
                    {Number(f.flat_fee_minor) ? ` + ${formatMoney(Number(f.flat_fee_minor), f.currency)}` : ""}
                  </span>
                ))
              ) : (
                <>
                  shown in your quote. <Badge variant="placeholder">[PLACEHOLDER: Buy & Ship fee structure]</Badge>
                </>
              )}
            </li>
            <li><strong>Shipping</strong>: from our hub to your address, by weight.</li>
            <li><strong>Duties estimate</strong>: customs charges we expect. Final duties are set by customs.</li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">Prohibited and restricted goods can’t be bought or shipped. See the prohibited items list.</p>
        </Panel>
      </div>
    </BizPage>
  );
}
