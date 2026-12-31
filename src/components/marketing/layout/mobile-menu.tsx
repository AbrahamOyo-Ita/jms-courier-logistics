"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Accordion, Dialog } from "radix-ui";

import { cn } from "@/lib/utils";
import { currentSection, PRIMARY_CTA, type SocialLink } from "@/lib/marketing/site-map";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useWords } from "@/components/marketing/words";
import { useNav } from "./nav-words";
import { SocialIcons } from "./social-icons";

/**
 * The bands that shoot across the screen, like the speed lines on the logo: each has its own
 * height (% of the screen), delay and duration, so no two move together. The heights add up
 * to 100.
 */
const BANDS = [
  { height: 16, delay: 70, ms: 460, tip: "gold" },
  { height: 9, delay: 0, ms: 360, tip: "blue" },
  { height: 23, delay: 130, ms: 480, tip: "gold" },
  { height: 13, delay: 40, ms: 400, tip: "blue" },
  { height: 22, delay: 160, ms: 440, tip: "gold" },
  { height: 17, delay: 90, ms: 500, tip: "blue" },
] as const;

const LINE =
  "flex w-full items-center justify-between gap-4 py-2.5 text-left font-display text-[clamp(1.65rem,7.4vw,2.4rem)] leading-tight font-extrabold tracking-[-0.035em] outline-none transition-colors hover:text-gold-400 focus-visible:text-gold-400";

/**
 * The menu below 1280px. It takes the whole screen: bands of navy fly in from the right, the
 * links follow one by one, and both buttons stay at the bottom. Styles: marketing.css.
 */
export function MobileMenu({
  open,
  onOpenChange,
  onSearch,
  socials,
  pathname,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSearch: () => void;
  socials: SocialLink[];
  pathname: string;
}) {
  const close = () => onOpenChange(false);
  const current = currentSection(pathname);
  const nav = useNav();
  const t = useWords();
  let top = 0;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          className="site-menu fixed inset-0 z-50 overflow-hidden text-white"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{t("Menu")}</Dialog.Title>
          <div aria-hidden className="absolute inset-0">
            {BANDS.map((b, i) => {
              const style = {
                top: `${top}%`,
                height: `calc(${b.height}% + 2px)`,
                ["--delay" as string]: `${b.delay}ms`,
                ["--ms" as string]: `${b.ms}ms`,
              };
              top += b.height;
              return <span key={i} className="menu-band" data-tip={b.tip} style={style} />;
            })}
          </div>

          <div className="menu-body relative mx-auto flex h-full w-full max-w-[1100px] flex-col pt-safe pb-safe">
            <div className="flex h-[84px] shrink-0 items-center justify-between px-6 md:px-10">
              <Link href="/" onClick={close} aria-label="JMS home">
                <Logo tone="white" className="h-11" />
              </Link>
              <Dialog.Close className="group/x grid size-12 place-items-center rounded-full bg-white text-navy-950 transition-colors outline-none hover:bg-gold-400 focus-visible:ring-2 focus-visible:ring-gold-400">
                <X aria-hidden className="size-5 transition-transform duration-300 group-hover/x:rotate-90" />
                <span className="sr-only">{t("Close menu")}</span>
              </Dialog.Close>
            </div>

            <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 md:px-10">
              <button
                type="button"
                onClick={() => {
                  close();
                  onSearch();
                }}
                className="menu-item mb-3 flex h-12 w-full items-center gap-3 rounded-2xl border border-white/20 bg-white/5 px-4 text-left text-white/80 outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                style={{ ["--i" as string]: 0 }}
              >
                <Search aria-hidden className="size-5" />
                {t("Search or paste a tracking ID")}
              </button>
              <Accordion.Root type="single" collapsible>
                {nav.map((item, i) => {
                  const active = current === item.href;
                  const style = { ["--i" as string]: i + 1 };
                  if (item.kind === "link")
                    return (
                      <div key={item.href} className="menu-item border-b border-white/15" style={style}>
                        <Link
                          href={item.href}
                          onClick={close}
                          aria-current={pathname === item.href ? "page" : undefined}
                          className={cn(LINE, "group/line", active && "text-gold-400")}
                        >
                          {item.label}
                          <ArrowUpRight
                            aria-hidden
                            className="size-6 text-white/50 transition-[transform,color] duration-300 group-hover/line:rotate-45 group-hover/line:text-gold-400"
                          />
                        </Link>
                      </div>
                    );
                  return (
                    <Accordion.Item
                      key={item.id}
                      value={item.id}
                      className="menu-item border-b border-white/15"
                      style={style}
                    >
                      <Accordion.Header>
                        <Accordion.Trigger
                          className={cn(LINE, "group/line data-[state=open]:text-gold-400", active && "text-gold-400")}
                        >
                          {item.label}
                          {/* A plus that turns into a minus. */}
                          <span aria-hidden className="relative size-6">
                            <span className="absolute top-1/2 left-0.5 h-[2.5px] w-5 -translate-y-1/2 rounded-full bg-current" />
                            <span className="absolute top-1/2 left-0.5 h-[2.5px] w-5 -translate-y-1/2 rotate-90 rounded-full bg-current transition-transform duration-300 group-data-[state=open]/line:rotate-0" />
                          </span>
                        </Accordion.Trigger>
                      </Accordion.Header>
                      <Accordion.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                        <ul className="grid gap-x-6 pb-4 sm:grid-cols-2">
                          {item.items.map((link) => {
                            const Icon = link.icon;
                            return (
                              <li key={link.href}>
                                <Link
                                  href={link.href}
                                  onClick={close}
                                  aria-current={pathname === link.href ? "page" : undefined}
                                  className="flex min-h-13 items-center gap-3.5 rounded-xl py-1.5 transition-colors outline-none hover:text-gold-400 focus-visible:text-gold-400 aria-[current=page]:text-gold-400"
                                >
                                  {Icon ? (
                                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-gold-400">
                                      <Icon aria-hidden className="size-[18px]" />
                                    </span>
                                  ) : null}
                                  <span className="flex min-w-0 flex-col">
                                    <span className="font-semibold">{link.label}</span>
                                    <span className="text-[13px] leading-snug text-white/70">{link.description}</span>
                                  </span>
                                </Link>
                              </li>
                            );
                          })}
                          {item.id === "services" ? (
                            <li>
                              <Link
                                href={item.href}
                                onClick={close}
                                className="flex min-h-13 items-center font-semibold text-gold-400 outline-none focus-visible:text-white"
                              >
                                {t("View all services")}
                              </Link>
                            </li>
                          ) : null}
                        </ul>
                      </Accordion.Content>
                    </Accordion.Item>
                  );
                })}
              </Accordion.Root>
              <div
                className="menu-item mt-4 flex items-center justify-between"
                style={{ ["--i" as string]: nav.length + 1 }}
              >
                <Link
                  href="/login"
                  onClick={close}
                  className="flex min-h-11 items-center text-lg font-semibold transition-colors outline-none hover:text-gold-400 focus-visible:text-gold-400"
                >
                  {t("Log in")}
                </Link>
                <SocialIcons links={socials} itemClassName="text-white/80 hover:bg-white/10 hover:text-white" />
              </div>
            </nav>

            <div
              className="menu-item grid shrink-0 grid-cols-2 gap-2.5 px-6 pt-3 pb-5 md:px-10"
              style={{ ["--i" as string]: nav.length + 1 }}
            >
              <Button asChild size="lg" variant="gold" className="w-full">
                <Link href={PRIMARY_CTA.href} onClick={close}>
                  {t("Send a Package")}
                </Link>
              </Button>
              <Button asChild size="lg" variant="glass" className="w-full">
                <Link href="/track" onClick={close}>
                  {t("Track Package")}
                </Link>
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
