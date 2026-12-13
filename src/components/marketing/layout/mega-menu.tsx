"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { NavigationMenu } from "radix-ui";

import { cn } from "@/lib/utils";
import { MAIN_NAV } from "@/lib/marketing/site-map";

/** The menu entry for a path: exact for Home, prefix match for the rest (/services/x → Services). */
export function currentSection(pathname: string): string | null {
  let best: string | null = null;
  for (const { href } of MAIN_NAV) {
    const match = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
    if (match && (!best || href.length > best.length)) best = href;
  }
  return best;
}

/**
 * Desktop navigation pill. Radix NavigationMenu gives keyboard support (arrows, Esc,
 * focus return) and correct ARIA for the two mega menus.
 */
export function DesktopNav({ tone, pathname }: { tone: "dark" | "light"; pathname: string }) {
  const current = currentSection(pathname);
  const dark = tone === "dark";

  const itemClass = (active: boolean) =>
    cn(
      "inline-flex h-10 items-center gap-1 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2",
      dark
        ? "text-white/85 hover:bg-white/10 hover:text-white focus-visible:ring-white/70 data-[state=open]:bg-white/10"
        : "text-slate-600 hover:bg-white hover:text-slate-900 focus-visible:ring-blue-500 data-[state=open]:bg-white",
      active && (dark ? "bg-white/15 text-white" : "bg-white text-blue-700 shadow-sm"),
    );

  return (
    <NavigationMenu.Root className="relative z-10 hidden xl:block" delayDuration={80}>
      <NavigationMenu.List
        className={cn(
          "flex items-center gap-0.5 rounded-full border p-1 transition-colors",
          dark ? "border-white/20 bg-white/10 backdrop-blur-md" : "border-slate-100 bg-slate-50",
        )}
      >
        {MAIN_NAV.map((item) =>
          item.kind === "link" ? (
            <NavigationMenu.Item key={item.href}>
              <NavigationMenu.Link asChild active={current === item.href}>
                <Link
                  href={item.href}
                  className={itemClass(current === item.href)}
                  aria-current={current === item.href ? "page" : undefined}
                >
                  {item.label}
                </Link>
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          ) : (
            <NavigationMenu.Item key={item.id} value={item.id}>
              <NavigationMenu.Trigger className={cn(itemClass(current === item.href), "group")}>
                {item.label}
                <ChevronDown
                  aria-hidden
                  className="size-3.5 transition-transform duration-200 group-data-[state=open]:rotate-180"
                />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content className="w-[min(760px,calc(100vw-48px))] p-3 data-[motion^=from-]:animate-in data-[motion^=from-]:fade-in data-[motion^=to-]:animate-out data-[motion^=to-]:fade-out">
                <div className="grid grid-cols-[1fr_240px] gap-3">
                  <ul className="grid grid-cols-2 gap-1">
                    {item.items.map((link) => {
                      const Icon = link.icon;
                      return (
                        <li key={link.href}>
                          <NavigationMenu.Link asChild>
                            <Link
                              href={link.href}
                              className="flex gap-3 rounded-2xl p-3 transition-colors outline-none hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500"
                            >
                              {Icon ? (
                                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-700/8 text-blue-700">
                                  <Icon aria-hidden className="size-5" />
                                </span>
                              ) : null}
                              <span className="flex flex-col gap-0.5">
                                <span className="text-sm font-semibold text-slate-900">{link.label}</span>
                                <span className="text-[13px] leading-snug text-slate-600">{link.description}</span>
                              </span>
                            </Link>
                          </NavigationMenu.Link>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="flex flex-col justify-between gap-4 rounded-2xl bg-navy-900 p-5 text-white">
                    <div className="flex flex-col gap-2">
                      <p className="font-display text-lg font-bold">{item.featured.title}</p>
                      <p className="text-sm leading-relaxed text-white/75">{item.featured.body}</p>
                    </div>
                    <NavigationMenu.Link asChild>
                      <Link
                        href={item.featured.href}
                        className="inline-flex w-fit items-center gap-2 rounded-full bg-gold-500 py-1.5 pr-1.5 pl-4 text-sm font-semibold text-navy-950 outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        {item.featured.cta}
                        <span className="grid size-7 place-items-center rounded-full bg-navy-950 text-gold-400">
                          <ArrowUpRight aria-hidden className="size-4" />
                        </span>
                      </Link>
                    </NavigationMenu.Link>
                    <Link
                      href={item.href}
                      className="text-sm text-white/75 underline-offset-4 hover:text-white hover:underline"
                    >
                      View all {item.label.toLowerCase()}
                    </Link>
                  </div>
                </div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          ),
        )}
      </NavigationMenu.List>
      <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3">
        <NavigationMenu.Viewport className="h-(--radix-navigation-menu-viewport-height) w-(--radix-navigation-menu-viewport-width) origin-top overflow-hidden rounded-3xl border border-slate-100 bg-white text-slate-900 shadow-lift transition-[width,height] duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:zoom-in-95 data-[state=open]:fade-in" />
      </div>
    </NavigationMenu.Root>
  );
}
