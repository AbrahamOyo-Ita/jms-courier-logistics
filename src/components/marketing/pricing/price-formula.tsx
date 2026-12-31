import { Banknote, FileCheck2, Fuel, Percent, Route as RouteIcon, Scale, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const LOOK: { icon: LucideIcon; panel: string; chip: string }[] = [
  { icon: Banknote, panel: "bg-blue-700 text-white", chip: "bg-white/15 text-white" },
  { icon: Scale, panel: "bg-[#E4ECFF] text-slate-900", chip: "bg-white text-blue-700" },
  { icon: RouteIcon, panel: "bg-gold-400 text-navy-950", chip: "bg-white/70 text-navy-950" },
  { icon: Fuel, panel: "bg-slate-50 text-slate-900", chip: "bg-white text-blue-700" },
  { icon: FileCheck2, panel: "bg-navy-950 text-white", chip: "bg-white/15 text-gold-400" },
  { icon: Percent, panel: "bg-[#E4ECFF] text-slate-900", chip: "bg-white text-blue-700" },
];

/**
 * How a price is built: the parts on the left, the sum they make on the right. Pointing at a
 * part lights up its line in the sum (`.price-sum` in marketing.css), and back.
 */
export function PriceFormula({
  parts,
  sum,
  note,
}: {
  parts: { title: string; body: string }[];
  /** One line per part, in the same order, then the total. */
  sum: { sign: string; label: string; detail: string }[];
  note: string;
}) {
  return (
    <div className="price-sum grid grid-cols-[minmax(0,1fr)] gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
        {parts.map((p, i) => {
          const { icon: Icon, panel, chip } = LOOK[i % LOOK.length]!;
          return (
            <li
              key={p.title}
              data-part={i}
              className={cn("flex min-h-[176px] flex-col gap-2 rounded-[28px] p-6 lg:min-h-[214px]", panel)}
            >
              <span className={cn("mb-auto grid size-12 place-items-center rounded-2xl", chip)}>
                <Icon aria-hidden className="size-6" strokeWidth={1.75} />
              </span>
              <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.01em]">{p.title}</h3>
              <p className="text-[15px] leading-relaxed opacity-90">{p.body}</p>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-col rounded-[28px] bg-navy-950 p-6 text-white md:p-8">
        <ul className="flex flex-1 flex-col justify-between">
          {sum.map((s, i) => {
            const total = i === sum.length - 1;
            return (
              <li
                key={s.label}
                data-line={i}
                className={cn(
                  "-mx-3 grid grid-cols-[28px_minmax(0,1fr)] items-baseline gap-x-3 rounded-2xl px-3 py-3 transition-colors duration-200",
                  total && "mt-3 bg-gold-400 py-4 text-navy-950",
                )}
              >
                <span
                  aria-hidden
                  className={cn("font-display text-2xl leading-none font-extrabold", !total && "text-gold-400")}
                >
                  {s.sign}
                </span>
                <span className="font-display text-lg font-bold">{s.label}</span>
                <span className={cn("col-start-2 text-sm", total ? "text-navy-950/80" : "text-white/75")}>
                  {s.detail}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-5 text-sm leading-relaxed text-white/75">{note}</p>
      </div>
    </div>
  );
}
