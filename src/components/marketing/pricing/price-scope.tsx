import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";

/** What the price covers, or what it leaves out: ticks on blue, crosses on gold. */
export function PriceScope({ tone, title, items }: { tone: "in" | "out"; title: string; items: string[] }) {
  const included = tone === "in";
  const Icon = included ? Check : X;
  return (
    <div
      className={cn(
        "flex flex-col gap-5 rounded-[28px] p-6 md:p-8",
        included ? "bg-blue-700 text-white" : "bg-gold-400 text-navy-950",
      )}
    >
      <h3 className="font-display text-2xl font-bold tracking-[-0.02em]">{title}</h3>
      <ul className="flex flex-col gap-3">
        {items.map((i) => (
          <li key={i} className="flex gap-3 text-[17px] leading-relaxed">
            <span
              className={cn(
                "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full",
                included ? "bg-gold-400 text-navy-950" : "bg-navy-950 text-white",
              )}
            >
              <Icon aria-hidden className="size-3.5" strokeWidth={3} />
            </span>
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}
