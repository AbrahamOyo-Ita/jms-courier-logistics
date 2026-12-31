"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clock, Scale } from "lucide-react";

import { formatKg, formatMoney } from "@/lib/pricing/engine";
import { formatTransit } from "@/lib/network/serviceability";
import { PARCEL_TYPE_LABELS } from "@/lib/quotes/schema";
import { loginHrefForQuote, parseShipParams, signupHrefForQuote } from "@/lib/services/ship-params";
import { getQuickQuote, type QuoteActionResult } from "@/server/actions/quote";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWords } from "@/components/marketing/words";

/**
 * The quote chosen with "Book this" (carried in the /ship URL). Re-priced on the
 * server so the figure is always current, then handed to sign-in with the whole quote
 * in `next` so it survives login (Phase 2 honours `next`).
 */
export function SelectedQuote({ cityNames }: { cityNames: Record<string, string> }) {
  const t = useWords();
  const params = useSearchParams();
  const key = params.toString();
  const quote = React.useMemo(() => parseShipParams(new URLSearchParams(key)), [key]);
  const [result, setResult] = React.useState<QuoteActionResult | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!quote) return;
    let live = true;
    setResult(null);
    getQuickQuote(quote.request).then((r) => {
      if (!live) return;
      setResult(r);
      requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
    });
    return () => {
      live = false;
    };
  }, [quote]);

  if (!quote) return null;
  const name = (id: string) => cityNames[id] ?? id;
  const route = `${name(quote.request.originCityId)} → ${name(quote.request.destinationCityId)}`;

  return (
    <div
      ref={ref}
      id="your-quote"
      tabIndex={-1}
      aria-live="polite"
      className="flex scroll-mt-28 flex-col gap-5 rounded-3xl border-2 border-blue-500/30 bg-accent p-6 outline-none md:p-8"
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-blue-700">{t("Your quote")}</p>
        <h3 className="font-display text-2xl font-bold text-slate-900">{route}</h3>
        <p className="text-slate-600">
          {PARCEL_TYPE_LABELS[quote.request.parcelType]} · {quote.request.weightKg} kg · {quote.request.lengthCm} ×{" "}
          {quote.request.widthCm} × {quote.request.heightCm} cm
        </p>
      </div>
      {result === null ? (
        <p className="text-slate-600">{t("Checking the latest price…")}</p>
      ) : !result.ok ? (
        <p className="text-slate-700">
          {result.reason === "unserviceable"
            ? t(
                "This route is not open for booking right now. Use the calculator below to pick another route, or ask to be notified when it opens.",
              )
            : t("We couldn't read this quote. Please enter the details again below.")}
        </p>
      ) : (
        <QuoteOptions result={result} tier={quote.tier} />
      )}
      {result?.ok ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button asChild size="lg" arrow>
            <Link href={loginHrefForQuote(quote)}>{t("Sign in to book")}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={signupHrefForQuote(quote)}>{t("Create an account")}</Link>
          </Button>
          <p className="text-sm text-slate-600">{t("Your quote is kept while you sign in.")}</p>
        </div>
      ) : null}
    </div>
  );
}

function QuoteOptions({ result, tier }: { result: Extract<QuoteActionResult, { ok: true }>; tier: string | null }) {
  const t = useWords();
  const chosen = result.options.filter((o) => !tier || o.tier === tier);
  const shown = chosen.length ? chosen : result.options;
  return (
    <div className="flex flex-col gap-3">
      {shown.some((o) => o.placeholder) ? (
        <Badge variant="placeholder" className="w-fit">
          [PLACEHOLDER rates: awaiting JMS rate cards]
        </Badge>
      ) : null}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        {shown.map((o) => (
          <li key={o.routeId} className="flex flex-col gap-2 rounded-2xl bg-white p-5">
            <p className="font-display text-lg font-bold text-slate-900">{o.label}</p>
            <p className="font-mono text-2xl font-semibold text-blue-700">
              {formatMoney(o.breakdown.total, o.breakdown.currency)}
            </p>
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <Clock aria-hidden className="size-4 text-blue-700" />
              {formatTransit(o.transitDaysMin, o.transitDaysMax)}
              {result.international ? t(" plus customs clearance") : ""}
            </p>
            <p className="flex items-center gap-2 text-sm text-slate-600">
              <Scale aria-hidden className="size-4 text-blue-700" />
              Charged on {formatKg(o.breakdown.chargeableGrams)}
            </p>
          </li>
        ))}
      </ul>
      {tier && !chosen.length ? (
        <p className="text-sm text-slate-600">
          {t("The service you picked is no longer offered here; these are the current options.")}
        </p>
      ) : null}
    </div>
  );
}

/** Closing CTA: sign in with the current /ship quote (if any) carried in `next`. */
export function SignInToBook() {
  const t = useWords();
  const params = useSearchParams();
  const quote = parseShipParams(params);
  return (
    <Button asChild size="lg" variant="white" arrow>
      <Link href={loginHrefForQuote(quote)}>{t("Sign in to book")}</Link>
    </Button>
  );
}
