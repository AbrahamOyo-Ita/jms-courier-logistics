import { Check } from "lucide-react";
import { BUY_SHIP_FLOW, BUY_SHIP_STATUS_META, type BuyShipStatus } from "@/lib/buyship/schema";

export function BuyShipChip({ status }: { status: string }) {
  const tone: Record<string, string> = {
    requested: "bg-slate-100 text-slate-700",
    quoted: "bg-amber-50 text-amber-900",
    cancelled: "bg-slate-100 text-slate-500",
    delivered: "bg-green-100 text-green-900",
  };
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone[status] ?? "bg-blue-50 text-blue-800"}`}>
      {BUY_SHIP_STATUS_META[status as BuyShipStatus]?.label ?? status}
    </span>
  );
}

/** Horizontal step tracker for the Buy & Ship flow (vertical on phones). */
export function BuyShipSteps({ status }: { status: string }) {
  const current = BUY_SHIP_FLOW.indexOf(status as BuyShipStatus);
  return (
    <ol className="grid gap-3 sm:grid-cols-7" aria-label="Progress">
      {BUY_SHIP_FLOW.map((s, i) => {
        const done = status !== "cancelled" && i <= current;
        return (
          <li key={s} className="flex items-center gap-2 sm:flex-col sm:items-start" aria-current={i === current ? "step" : undefined}>
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800"}`}>
              {done && i < current ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={`text-xs font-semibold ${done ? "" : "text-muted-foreground"}`}>{BUY_SHIP_STATUS_META[s].label}</span>
          </li>
        );
      })}
    </ol>
  );
}
