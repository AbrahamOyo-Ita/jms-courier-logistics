"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { MAIN_NAV, PRIMARY_CTA, type SocialLink } from "@/lib/marketing/site-map";
import { Logo } from "@/components/brand/logo";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { SocialIcons } from "./social-icons";

/**
 * Full-height mobile menu: accordion groups for the mega menus, both primary CTAs
 * pinned at the bottom above the safe area.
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
  return (
    <SheetPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-navy-950/50 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=open]:animate-in data-[state=open]:fade-in" />
        <SheetPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col bg-white pt-safe pb-safe data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right sm:left-auto sm:w-[420px] sm:rounded-l-[28px]"
          aria-describedby={undefined}
        >
          <SheetPrimitive.Title className="sr-only">Menu</SheetPrimitive.Title>
          <div className="flex h-16 shrink-0 items-center justify-between px-5">
            <Link href="/" onClick={close} aria-label="JMS home">
              <Logo className="h-10" />
            </Link>
            <SheetPrimitive.Close className="grid size-11 place-items-center rounded-full bg-slate-50 text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <X aria-hidden className="size-5" />
              <span className="sr-only">Close menu</span>
            </SheetPrimitive.Close>
          </div>
          <nav aria-label="Main" className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
            <button
              type="button"
              onClick={() => {
                close();
                onSearch();
              }}
              className="mb-3 flex h-12 w-full items-center gap-3 rounded-2xl bg-slate-50 px-4 text-left text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Search aria-hidden className="size-5" />
              Search or paste a tracking ID
            </button>
            <Accordion type="multiple" className="flex flex-col">
              {MAIN_NAV.map((item) =>
                item.kind === "link" ? (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={close}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={cn(
                      "flex min-h-14 items-center border-b border-slate-100 font-display text-lg font-semibold text-slate-900 outline-none focus-visible:text-blue-700",
                      pathname === item.href && "text-blue-700",
                    )}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <AccordionItem key={item.id} value={item.id} className="border-slate-100">
                    <AccordionTrigger className="min-h-14 items-center py-0 font-display text-lg font-semibold text-slate-900 hover:no-underline">
                      {item.label}
                    </AccordionTrigger>
                    <AccordionContent>
                      <ul className="flex flex-col gap-1 pb-2">
                        {item.items.map((link) => {
                          const Icon = link.icon;
                          return (
                            <li key={link.href}>
                              <Link
                                href={link.href}
                                onClick={close}
                                className="flex min-h-12 items-center gap-3 rounded-xl px-2 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500"
                              >
                                {Icon ? <Icon aria-hidden className="size-5 text-blue-700" /> : null}
                                <span className="flex flex-col">
                                  <span className="text-[15px] font-medium text-slate-900">{link.label}</span>
                                  <span className="text-[13px] text-slate-600">{link.description}</span>
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                        <li>
                          <Link
                            href={item.href}
                            onClick={close}
                            className="flex min-h-11 items-center px-2 text-sm font-semibold text-blue-700"
                          >
                            View all {item.label.toLowerCase()}
                          </Link>
                        </li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                ),
              )}
            </Accordion>
            <div className="mt-4 flex items-center justify-between">
              <Link href="/login" onClick={close} className="flex min-h-11 items-center font-semibold text-slate-900">
                Log in
              </Link>
              <SocialIcons links={socials} itemClassName="text-slate-600 hover:bg-slate-50 hover:text-slate-900" />
            </div>
          </nav>
          <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-100 px-5 pt-3 pb-3">
            <Button asChild size="lg" className="w-full">
              <Link href={PRIMARY_CTA.href} onClick={close}>
                Send a Package
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full">
              <Link href="/track" onClick={close}>
                Track Package
                <ArrowUpRight aria-hidden />
              </Link>
            </Button>
          </div>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
