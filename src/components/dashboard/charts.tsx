"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Text alternative for a chart: the same numbers as a table, for screen readers. */
function DataTable({ caption, rows }: { caption: string; rows: { label: string; value: string }[] }) {
  return (
    // Hidden through a wrapper: a table ignores the 1px height and would stretch the page.
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.label}-${i}`}>
              <th scope="row">{r.label}</th>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Pill columns. The current period is the lead mark and carries its value; others show on hover. */
export function PillBars({
  data,
  label,
}: {
  /** `display` is the formatted value (money, for example); the plain number is the default. */
  data: { label: string; value: number; display?: string; current?: boolean }[];
  label: string;
}) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div>
      <div aria-hidden className="flex h-44 items-end">
        {data.map((d, i) => (
          <div key={`${d.label}-${i}`} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            <span
              className={cn(
                "mb-1.5 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap tabular-nums transition-opacity",
                d.current ? "bg-navy-900 text-white dark:bg-blue-600" : "opacity-0 group-hover:opacity-100",
              )}
            >
              {d.display ?? d.value.toLocaleString("en-NG")}
            </span>
            <motion.span
              initial={reduce ? false : { scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.6, delay: i * 0.04, ease: EASE }}
              style={{ height: d.value ? `${Math.max(12, (d.value / max) * 70)}%` : 6, transformOrigin: "bottom" }}
              className={cn(
                "w-[min(24px,62%)] rounded-full",
                !d.value ? "bg-border" : d.current ? "ink-panel" : "bg-mark-quiet group-hover:bg-mark",
              )}
            />
            <span
              className={cn(
                "mt-2.5 max-w-full truncate text-xs",
                d.current ? "font-bold text-foreground" : "text-muted-foreground",
              )}
            >
              {d.label}
            </span>
          </div>
        ))}
      </div>
      <DataTable caption={label} rows={data.map((d) => ({ label: d.label, value: d.display ?? String(d.value) }))} />
    </div>
  );
}

const R = 78;
const STROKE = 25;
const CAP = (STROKE / 2 / R) * (180 / Math.PI);

function arc(from: number, to: number) {
  const p = (deg: number) => {
    const a = (Math.PI * (180 - deg)) / 180;
    return `${(100 + R * Math.cos(a)).toFixed(2)} ${(96 - R * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${p(from)} A ${R} ${R} 0 0 1 ${p(to)}`;
}

/** Half-circle share: how much of a whole is fine, and how much is not. */
export function Gauge({
  good,
  bad,
  goodLabel,
  badLabel,
  emptyLabel,
}: {
  good: number;
  bad: number;
  goodLabel: string;
  badLabel: string;
  emptyLabel: string;
}) {
  const reduce = useReducedMotion();
  const total = good + bad;
  // Never round a real problem away: 99.6% reads as 99%, not 100%.
  const pct = total
    ? bad && good
      ? Math.min(99, Math.max(1, Math.round((good / total) * 100)))
      : bad
        ? 0
        : 100
    : null;
  const span = 180 - CAP * 2;
  const gap = CAP * 2 + 3;
  const split = CAP + Math.max(1, (span - gap) * (total ? good / total : 0));
  const draw = (delay: number) =>
    reduce
      ? {}
      : { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { duration: 0.8, delay, ease: EASE } };
  return (
    <div>
      <div
        role="img"
        aria-label={pct === null ? emptyLabel : `${pct}% ${goodLabel}: ${good} of ${total}. ${bad} ${badLabel}.`}
        className="relative mx-auto max-w-[230px]"
      >
        <svg
          viewBox="0 0 200 110"
          className="w-full"
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          aria-hidden
        >
          {pct === null || !good || !bad ? (
            <motion.path
              d={arc(CAP, 180 - CAP)}
              stroke={pct === null ? "var(--secondary)" : bad ? "var(--mark-alert)" : "var(--mark)"}
              {...(pct === null ? {} : draw(0))}
            />
          ) : (
            <>
              <motion.path d={arc(CAP, split)} stroke="var(--mark)" {...draw(0)} />
              <motion.path
                d={arc(Math.min(split + gap, 179 - CAP), 180 - CAP)}
                stroke="var(--mark-alert)"
                {...draw(0.35)}
              />
            </>
          )}
        </svg>
        <span
          aria-hidden
          className="absolute inset-x-0 bottom-0 text-center font-display text-4xl leading-none font-bold tracking-tight tabular-nums"
        >
          {pct === null ? "–" : `${pct}%`}
        </span>
      </div>
      {total ? (
        <ul aria-hidden className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-mark" /> {good} {goodLabel}
          </li>
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-mark-alert" /> {bad} {badLabel}
          </li>
        </ul>
      ) : (
        <p className="mt-3 text-center text-xs text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}

export type Trend = { points: { label: string; value: number }[]; total: number; previous: number };

/** Daily line with its total and the change on the period before. Hover or arrow keys read a day. */
export function TrendLine({ trend, unit, goodWhen = "up" }: { trend: Trend; unit: string; goodWhen?: "up" | "down" }) {
  const { points, total, previous } = trend;
  const [at, setAt] = React.useState<number | null>(null);
  const top = Math.max(2, Math.ceil(Math.max(...points.map((p) => p.value)) / 2) * 2);
  const last = points.length - 1;
  const x = (i: number) => (last > 0 ? (i / last) * 100 : 0);
  const y = (v: number) => 100 - (v / top) * 100;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`).join(" ");
  const diff = total - previous;
  const active = at === null ? null : points[at]!;
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last))));
  };
  const Icon = diff < 0 ? TrendingDown : TrendingUp;
  const good = diff !== 0 && diff > 0 === (goodWhen === "up");
  return (
    <div>
      <p className="font-display text-4xl leading-none font-bold tracking-tight tabular-nums">
        {total.toLocaleString("en-NG")}
      </p>
      <p
        className={cn(
          "mt-2 flex items-center gap-1.5 text-sm",
          diff === 0
            ? "text-muted-foreground"
            : good
              ? "text-[#0f6b32] dark:text-[#9be3b6]"
              : "text-[#8a4b00] dark:text-[#f5b453]",
        )}
      >
        {diff === 0
          ? "Same as the four weeks before"
          : `${Math.abs(diff).toLocaleString("en-NG")} ${diff > 0 ? "more" : "fewer"} than the four weeks before`}
        {diff !== 0 ? <Icon className="size-4 shrink-0" aria-hidden /> : null}
      </p>
      <div className="mt-6 grid grid-cols-[auto_1fr] gap-x-3">
        <div aria-hidden className="relative w-7 text-right text-xs text-muted-foreground tabular-nums">
          {[top, top / 2, 0].map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(t)}%` }}>
              {t}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${unit} per day`}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={at ?? last}
          aria-valuetext={`${points[at ?? last]!.label}: ${points[at ?? last]!.value} ${unit}`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
            if (!step) return;
            e.preventDefault();
            setAt((i) => Math.max(0, Math.min(last, (i ?? last) + (i === null ? 0 : step))));
          }}
          className="relative h-36 touch-pan-y rounded-lg"
        >
          {[0, 50, 100].map((t) => (
            <span key={t} aria-hidden className="absolute inset-x-0 h-px bg-border" style={{ top: `${t}%` }} />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            <path d={`${line} L100 100 L0 100 Z`} fill="var(--mark)" opacity={0.09} />
            <path
              d={line}
              fill="none"
              stroke="var(--mark)"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {active && at !== null ? (
            <span aria-hidden className="absolute inset-y-0 w-px bg-mark-quiet" style={{ left: `${x(at)}%` }} />
          ) : null}
          <span
            aria-hidden
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-mark"
            style={{ left: `${x(at ?? last)}%`, top: `${y(points[at ?? last]!.value)}%` }}
          />
          {active && at !== null ? (
            <span
              aria-hidden
              className="pointer-events-none absolute -top-3 z-10 -translate-y-full rounded-xl bg-navy-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lift"
              style={{ left: `${x(at)}%`, transform: `translate(${-x(at)}%, -100%)` }}
            >
              <strong className="tabular-nums">{active.value}</strong> {unit}, {active.label}
            </span>
          ) : null}
        </div>
        <span />
        <div aria-hidden className="mt-2.5 flex justify-between text-xs text-muted-foreground">
          <span>{points[0]?.label}</span>
          <span>{points[last]?.label}</span>
        </div>
      </div>
      <DataTable caption={`${unit} per day`} rows={points.map((p) => ({ label: p.label, value: String(p.value) }))} />
    </div>
  );
}
