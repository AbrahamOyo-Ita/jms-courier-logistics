"use client";

import Link from "next/link";

import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/auth/navigation";
import { NAV_ICONS } from "@/components/portal/nav-icons";

/** Width of the notched centre piece; the path below is drawn for 104 × 68. */
const NOTCH_W = 104;

/**
 * Floating mobile tab bar: a white pill with a curved notch holding the portal's main
 * action as a raised round button (Send, New shipment, Scan …). Up to two tabs sit
 * either side. Only shown below `md`; respects the home-indicator safe area.
 */
export function MobileTabBar({
  left,
  fab,
  right,
  active,
}: {
  left: NavItem[];
  fab: NavItem | null;
  right: NavItem[];
  active: string | null;
}) {
  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,var(--safe-bottom))] md:hidden"
    >
      <div className="pointer-events-auto relative mx-auto h-[68px] max-w-md [filter:drop-shadow(0_14px_28px_rgba(6,18,46,0.14))_drop-shadow(0_2px_6px_rgba(6,18,46,0.06))] dark:[filter:drop-shadow(0_14px_28px_rgba(0,0,0,0.5))]">
        {/* Surface: two rounded halves joined by the notch. */}
        <div aria-hidden className="absolute inset-0 flex">
          {fab ? (
            <>
              <div className="-mr-px flex-1 rounded-l-[28px] bg-card" />
              <svg width={NOTCH_W} height="68" viewBox="0 0 104 68" className="shrink-0 fill-card">
                <path d="M0 0H4C12 0 14 4 15.3 10A37 37 0 0 0 88.7 10C90 4 92 0 100 0H104V68H0Z" />
              </svg>
              <div className="-ml-px flex-1 rounded-r-[28px] bg-card" />
            </>
          ) : (
            <div className="flex-1 rounded-[28px] bg-card" />
          )}
        </div>

        <ul className="relative flex h-full items-stretch px-1">
          {left.map((t) => (
            <Tab key={t.href} item={t} active={t.href === active} />
          ))}
          {fab ? (
            <li className="relative shrink-0" style={{ width: NOTCH_W }}>
              <Fab item={fab} active={fab.href === active} />
            </li>
          ) : null}
          {right.map((t) => (
            <Tab key={t.href} item={t} active={t.href === active} />
          ))}
        </ul>
      </div>
    </nav>
  );
}

function Tab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = NAV_ICONS[item.icon];
  return (
    <li className="flex min-w-0 flex-1">
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-1 rounded-2xl text-[11px] tracking-[-0.01em] outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-95 motion-safe:transition-[color,transform]",
          active
            ? "font-semibold text-navy-950 dark:text-white"
            : "font-medium text-[#646d80] hover:text-navy-900 dark:text-white/55 dark:hover:text-white/80",
        )}
      >
        <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 1.8} aria-hidden />
        <span className="max-w-full truncate">{item.label}</span>
      </Link>
    </li>
  );
}

function Fab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = NAV_ICONS[item.icon];
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "absolute -top-[26px] left-1/2 grid size-[62px] -translate-x-1/2 place-items-center rounded-full text-white outline-none",
        "bg-[radial-gradient(circle_at_30%_25%,#1B3FA0_0%,#0A1A3F_55%,#06122E_100%)]",
        "shadow-[0_12px_24px_-8px_rgba(6,18,46,0.6),inset_0_1px_0_rgba(255,255,255,0.18)]",
        "focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 active:scale-95 motion-safe:transition-transform",
        active && "ring-2 ring-gold-400 ring-offset-2 ring-offset-card",
      )}
    >
      <Icon className="size-6" strokeWidth={2} aria-hidden />
    </Link>
  );
}
