import * as React from "react";
import { Bell, Check, FileText, Plane, Ship, Star, Truck } from "lucide-react";

import { cn } from "@/lib/utils";
import type { IconCard, ServiceIconName } from "@/content/services/types";
import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { Box, Carton, On, PAINT, SentObject } from "./iso";

/**
 * What a service includes, on one board. Each part is shown doing its job in a small picture
 * (a scan timeline, an alert, a delivery code) instead of an icon. The pictures hold no real
 * figures: no prices, days or names that JMS has not confirmed (A5 rule 12).
 */
export function FeatureBoard({
  id,
  label,
  title,
  items,
}: {
  id: string;
  label: string;
  title: string;
  items: readonly IconCard[];
}) {
  return (
    <Section id={id} labelledBy={`${id}-heading`} tone="dark" className="md:py-16">
      <div className="flex flex-col gap-7 md:gap-9">
        <SectionHeading headingId={`${id}-heading`} label={label} title={title} tone="dark" layout="stack" />
        {/* A row to swipe on a phone, one board from there up. */}
        <ul
          tabIndex={0}
          aria-label={label}
          className={cn(
            "no-scrollbar outline-none focus-visible:ring-2 focus-visible:ring-gold-400",
            "max-sm:-mx-5 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-5 max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-5",
            "sm:grid sm:grid-cols-2 sm:gap-px sm:overflow-hidden sm:rounded-[28px] sm:bg-white/14 lg:rounded-[32px]",
            items.length === 4 ? "xl:grid-cols-4" : "lg:grid-cols-3",
          )}
        >
          {items.map((it) => (
            <li
              key={it.title}
              className="flex flex-col gap-6 bg-navy-900 p-6 transition-colors duration-300 hover:bg-[#0f2350] max-sm:w-[min(82vw,330px)] max-sm:shrink-0 max-sm:snap-start max-sm:rounded-[28px] sm:gap-5 md:p-7"
            >
              <div aria-hidden className="grid h-[132px] items-center justify-items-start sm:h-[124px]">
                <Picture icon={it.icon} alert={it.alert} />
              </div>
              <div>
                <h3 className="font-display text-xl leading-tight font-bold tracking-[-0.02em] md:text-[22px]">
                  {it.title}
                </h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-white/80">{it.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

const card = "rounded-2xl bg-white text-slate-900 shadow-lift";
const bar = "block h-2 rounded-full";

const PARCEL_ALERT = { title: "Out for delivery", body: "Your rider has the parcel." };

function Picture({ icon, alert = PARCEL_ALERT }: { icon: ServiceIconName; alert?: IconCard["alert"] }) {
  switch (icon) {
    case "clock":
      return (
        <div className="flex w-[260px] flex-col gap-4">
          {[
            { Icon: Plane, to: "94%", first: true },
            { Icon: Truck, to: "62%" },
            { Icon: Ship, to: "36%" },
          ].map(({ Icon, to, first }, i) => (
            <div key={i} className="relative h-6">
              <span className="absolute top-1/2 h-0.5 w-full -translate-y-1/2 rounded bg-white/15" />
              <span
                className={cn("absolute top-1/2 h-1 -translate-y-1/2 rounded", first ? "bg-gold-400" : "bg-blue-500")}
                style={{ width: to }}
              />
              <span
                className={cn(
                  "absolute top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full",
                  first ? "size-9 bg-gold-400 text-navy-950" : "size-7 bg-blue-600 text-white",
                )}
                style={{ left: to }}
              >
                <Icon strokeWidth={2} className={first ? "size-[18px] rotate-45" : "size-3.5"} />
              </span>
            </div>
          ))}
        </div>
      );
    case "gauge":
      return (
        <div className="flex w-[260px] flex-col gap-5 text-[13px] font-semibold">
          {[
            { name: "Express", to: "92%", first: true },
            { name: "Standard", to: "58%", first: false },
          ].map(({ name, to, first }) => (
            <div key={name} className="flex flex-col gap-2.5">
              {name}
              <span className="relative h-1 rounded bg-white/15">
                <span
                  className={cn("absolute inset-y-0 left-0 rounded", first ? "bg-gold-400" : "bg-blue-500")}
                  style={{ width: to }}
                />
                <span
                  className={cn(
                    "absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full",
                    first ? "bg-gold-400 text-navy-950" : "bg-blue-600 text-white",
                  )}
                  style={{ left: to }}
                >
                  <Truck strokeWidth={2} className="size-4" />
                </span>
              </span>
            </div>
          ))}
        </div>
      );
    case "scan-line":
      return (
        <div className="relative flex w-[280px] justify-between">
          <span className="absolute top-[17px] right-6 left-6 h-1 rounded bg-white/15" />
          <span className="absolute top-[17px] left-6 h-1 w-[56%] rounded bg-gold-400" />
          {["Pickup", "Hub", "On the way", "Delivered"].map((s, i) => (
            <span key={s} className="relative flex w-16 flex-col items-center gap-2.5 text-center text-xs font-medium">
              <span
                className={cn(
                  "grid size-9 place-items-center rounded-full",
                  i < 3 ? "bg-gold-400 text-navy-950" : "border-2 border-white/30 bg-navy-900",
                )}
              >
                {i < 3 ? <Check strokeWidth={3} className="size-4" /> : null}
              </span>
              <span className={i < 3 ? "text-white" : "text-white/70"}>{s}</span>
            </span>
          ))}
        </div>
      );
    case "bell":
      return (
        <div className="relative h-[108px] w-[280px]">
          <span className="absolute inset-x-5 bottom-0 h-14 rounded-2xl bg-white/15" />
          <span className="absolute inset-x-2.5 bottom-3 h-14 rounded-2xl bg-white/35" />
          <span className={cn(card, "absolute inset-x-0 top-0 flex items-center gap-3 p-3.5")}>
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-700 text-gold-400">
              <Bell className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex justify-between text-[15px] font-bold">
                {alert.title} <span className="text-xs font-normal text-slate-600">now</span>
              </span>
              <span className="block text-[13px] leading-snug text-slate-600">{alert.body}</span>
            </span>
          </span>
        </div>
      );
    case "camera":
      return (
        <div className="flex w-[280px] flex-col gap-3">
          <div className="flex gap-2.5">
            {["4", "8", "2", "1"].map((n) => (
              <span key={n} className={cn(card, "grid h-15 flex-1 place-items-center font-mono text-2xl font-medium")}>
                {n}
              </span>
            ))}
          </div>
          <span className="flex items-center gap-2 text-sm font-medium text-gold-400">
            <span className="grid size-5 place-items-center rounded-full bg-gold-400 text-navy-950">
              <Check strokeWidth={3.5} className="size-3" />
            </span>
            Code matches. Delivered.
          </span>
        </div>
      );
    case "shield-check":
      return (
        <div className={cn(card, "flex w-[250px] items-center gap-4 p-4")}>
          <span className="relative">
            <span className="grid size-16 place-items-center overflow-hidden rounded-2xl bg-blue-700">
              <svg viewBox="0 0 64 64" className="size-full">
                <circle cx="32" cy="25" r="11" fill="#ffc21a" />
                <path d="M10 64c0-15 10-23 22-23s22 8 22 23Z" fill="#ffc21a" />
              </svg>
            </span>
            <span className="absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full border-[3px] border-white bg-success text-white">
              <Check strokeWidth={3.5} className="size-3.5" />
            </span>
          </span>
          <span className="flex flex-1 flex-col gap-2">
            <span className="text-[15px] font-bold">Approved by JMS</span>
            <span className={cn(bar, "w-full bg-slate-100")} />
            <span className={cn(bar, "w-2/3 bg-slate-100")} />
          </span>
        </div>
      );
    case "globe":
      return (
        <div className="relative w-[230px]">
          <div className={cn(card, "flex h-[116px] -rotate-3 flex-col gap-2.5 p-4")}>
            <span className="flex items-center gap-2 text-[13px] font-bold">
              <FileText className="size-4 text-blue-700" /> Customs declaration
            </span>
            <span className={cn(bar, "w-3/5 bg-slate-100")} />
            <span className={cn(bar, "w-2/5 bg-slate-100")} />
            <span className={cn(bar, "w-1/2 bg-slate-100")} />
          </div>
          <span className="absolute -right-7 bottom-1 grid size-[86px] rotate-[-14deg] place-items-center rounded-full border-[3px] border-blue-700 bg-gold-400 text-center font-display text-[15px] leading-tight font-extrabold text-navy-950 outline-2 outline-offset-[-9px] outline-blue-700">
            Ready to clear
          </span>
        </div>
      );
    case "receipt":
      return (
        <div className={cn(card, "flex w-[236px] flex-col gap-2 px-4 py-3.5 text-[13px] leading-4")}>
          {[
            ["Base rate", "w-12"],
            ["Weight", "w-16"],
            ["Fuel", "w-9"],
          ].map(([name, w]) => (
            <span key={name} className="flex items-center justify-between text-slate-600">
              {name} <span className={cn(bar, w, "bg-slate-100")} />
            </span>
          ))}
          <span className="flex items-center justify-between border-t border-slate-900/15 pt-2 font-bold">
            Total <span className={cn(bar, "h-3 w-20 bg-gold-400")} />
          </span>
        </div>
      );
    case "scale":
      return (
        <svg viewBox="0 0 270 120" className="w-[270px]">
          <path d="M8 14C44 82 118 98 262 100V116H8Z" fill="#2e63e6" opacity=".28" />
          <path d="M8 14C44 82 118 98 262 100" fill="none" stroke="#ffc21a" strokeWidth="4" strokeLinecap="round" />
          <path d="M8 116h254" stroke="#ffffff" strokeOpacity=".3" strokeWidth="2" strokeLinecap="round" />
          <circle cx="196" cy="97.5" r="9" fill="#ffc21a" stroke="#0a1a3f" strokeWidth="4" />
          <text x="66" y="36" fill="#ffffff" fontSize="14" fontWeight="600">
            More kilos,
          </text>
          <text x="66" y="54" fill="#ffffff" fillOpacity=".8" fontSize="14">
            less for each one
          </text>
        </svg>
      );
    case "route":
      return (
        <svg viewBox="0 0 280 120" className="w-[280px]">
          <g stroke="#ffffff" strokeOpacity=".1" strokeWidth="7" fill="none">
            <path d="M0 34h280M0 88h280M58 0v120M132 0v120M214 0v120" />
          </g>
          <path
            d="M22 102h36V34h74v54h82V26h32"
            fill="none"
            stroke="#2e63e6"
            strokeWidth="6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d="M22 102h36V34h74v54h40"
            fill="none"
            stroke="#ffc21a"
            strokeWidth="6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx="22" cy="102" r="7" fill="#ffffff" />
          <circle cx="172" cy="88" r="20" fill="#ffc21a" opacity=".25" />
          <circle cx="172" cy="88" r="10" fill="#ffc21a" stroke="#0a1a3f" strokeWidth="4" />
          <path
            d="M246 34c-7-10-13-15-13-23a13 13 0 0 1 26 0c0 8-6 13-13 23Z"
            fill="#ffffff"
            transform="translate(0 2)"
          />
          <circle cx="246" cy="13" r="5" fill="#1b3fa0" />
        </svg>
      );
    case "wallet":
      return (
        <div className="relative h-[118px] w-[220px]">
          <span className="absolute inset-x-3 top-0 h-20 -rotate-3 rounded-2xl bg-gold-400" />
          <span className="absolute inset-x-0 bottom-0 flex h-[92px] flex-col justify-between rounded-2xl bg-blue-600 p-4 text-white shadow-lift">
            <span className="text-sm font-bold">JMS wallet</span>
            <span className="flex items-end justify-between">
              <span className="flex flex-col gap-2">
                <span className={cn(bar, "h-3 w-24 bg-white")} />
                <span className={cn(bar, "w-14 bg-white/45")} />
              </span>
              <span className="size-9 rounded-full border-[6px] border-gold-400" />
            </span>
          </span>
        </div>
      );
    case "warehouse":
      return (
        <svg viewBox="0 0 250 122" className="w-[250px]">
          <path d="M6 0v122M244 0v122" stroke="#6d95f5" strokeWidth="6" />
          {[54, 114].map((y) => (
            <rect key={y} x="3" y={y} width="244" height="6" fill="#6d95f5" />
          ))}
          {[
            [16, 18, 40, "#e8ecf3"],
            [62, 26, 34, "#f2a900"],
            [102, 12, 46, "#e8ecf3"],
            [154, 22, 36, "#2e63e6"],
            [196, 16, 38, "#e8ecf3"],
          ].map(([x, y, w, f]) => (
            <rect key={x} x={x} y={y} width={w} height={54 - Number(y)} rx="3" fill={String(f)} />
          ))}
          {[
            [16, 80, 48, "#2e63e6"],
            [70, 72, 36, "#e8ecf3"],
            [112, 84, 40, "#e8ecf3"],
            [158, 74, 34, "#f2a900"],
            [198, 80, 36, "#e8ecf3"],
          ].map(([x, y, w, f]) => (
            <rect key={x} x={x} y={y} width={w} height={114 - Number(y)} rx="3" fill={String(f)} />
          ))}
        </svg>
      );
    case "boxes":
      return <SentObject icon="store" a="blue" b="gold" className="w-[172px]" />;
    case "package":
      return <SentObject icon="shopping-bag" a="gold" b="blue" className="w-[172px]" />;
    case "truck":
      return <DeliveryTruck />;
    case "undo":
      return (
        <svg viewBox="-125 -92 250 142" className="w-[220px]">
          <Carton at={[-32, -32, 0]} size={[64, 64, 46]} c="gold" tape={PAINT.blue.top} />
          <path
            d="M74 22c34-20 34-74-14-92-40-15-84-4-104 14"
            fill="none"
            stroke="#6d95f5"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M-34-78l-14 24 27 4"
            fill="none"
            stroke="#6d95f5"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "ticket":
      return (
        <div className={cn(card, "flex w-[256px] items-stretch overflow-hidden")}>
          <span className="flex flex-1 flex-col justify-between gap-3 p-4">
            <span className="text-[15px] font-bold">Boarding ticket</span>
            <span className="flex flex-col gap-2">
              <span className={cn(bar, "w-full bg-slate-100")} />
              <span className={cn(bar, "w-3/5 bg-slate-100")} />
            </span>
          </span>
          <span className="grid place-items-center border-l-2 border-dashed border-slate-900/20 bg-gold-400 p-3.5">
            <svg viewBox="0 0 21 21" className="size-[76px]" fill="#0a1a3f">
              <path d="M0 0h7v7H0zM14 0h7v7h-7zM0 14h7v7H0z" />
              <path d="M1.5 1.5h4v4h-4zM15.5 1.5h4v4h-4zM1.5 15.5h4v4h-4z" fill="#ffc21a" />
              <path d="M2.5 2.5h2v2h-2zM16.5 2.5h2v2h-2zM2.5 16.5h2v2h-2zM9 0h2v3H9zM9 5h3v2H9zM0 9h3v2H0zM5 9h4v2H5zM11 9h2v4h-2zM15 9h3v2h-3zM19 11h2v3h-2zM9 13h2v3H9zM13 15h3v2h-3zM17 16h4v2h-4zM9 18h3v3H9zM14 19h4v2h-4z" />
            </svg>
          </span>
        </div>
      );
    case "heart":
      return (
        <div className={cn(card, "flex w-[256px] flex-col gap-3 p-4")}>
          <span className="text-[15px] font-bold">How was your trip?</span>
          <span className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                strokeWidth={1.5}
                className={cn("size-8", n < 5 ? "fill-gold-400 text-gold-500" : "text-slate-400")}
              />
            ))}
          </span>
        </div>
      );
    default:
      return <Star className="size-14 text-gold-400" strokeWidth={1.5} />;
  }
}

function DeliveryTruck() {
  const box = [-74, -24, 12] as const;
  const size = [94, 48, 58] as const;
  const cab = [24, -22, 12] as const;
  const cabSize = [32, 44, 40] as const;
  const wheel = (x: number) => {
    const cx = (x - 25) * 0.866;
    const cy = (x + 25) / 2 - 8;
    return (
      <g key={x}>
        <ellipse cx={cx} cy={cy} rx="8.5" ry="11.5" fill="#06122e" />
        <ellipse cx={cx} cy={cy} rx="3.5" ry="5" fill="#94a0b8" />
      </g>
    );
  };
  return (
    <svg viewBox="-112 -106 206 166" className="w-[170px]">
      <Box at={[-74, -20, 7]} size={[130, 40, 6]} c="deep" />
      <Box at={box} size={size} c="white" />
      <On side="left" at={box} size={size} rect={[0, 10, 94, 18]} fill={PAINT.gold.left} />
      <On side="left" at={box} size={size} rect={[28, 27, 66, 45]} fill={PAINT.blue.right} />
      <Box at={cab} size={cabSize} c="blue" />
      <On side="left" at={cab} size={cabSize} rect={[8, 18, 28, 34]} fill="#e8ecf3" />
      <On side="right" at={cab} size={cabSize} rect={[5, 18, 39, 35]} fill="#e8ecf3" />
      <On side="right" at={cab} size={cabSize} rect={[4, 5, 12, 10]} fill={PAINT.gold.top} />
      <On side="right" at={cab} size={cabSize} rect={[32, 5, 40, 10]} fill={PAINT.gold.top} />
      {[-52, 2, 42].map(wheel)}
    </svg>
  );
}
