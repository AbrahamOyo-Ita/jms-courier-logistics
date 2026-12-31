"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/cms", label: "Pages", also: "/admin/cms/pages" },
  { href: "/admin/cms/lists", label: "Lists" },
  { href: "/admin/cms/contact", label: "Contact details" },
  { href: "/admin/cms/search", label: "Google search" },
];

export function CmsTabs() {
  const path = usePathname();
  const known = TABS.slice(1).find((t) => path.startsWith(t.href));
  // A list's own screen (/admin/cms/faqs) belongs to Lists.
  const current = known ?? (path === "/admin/cms" || path.startsWith("/admin/cms/pages") ? TABS[0] : TABS[1]);
  return (
    <nav aria-label="Content sections" className="-mx-1 flex [scrollbar-width:none] gap-1 overflow-x-auto px-1 pb-1">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t === current ? "page" : undefined}
          className={cn(
            "flex h-11 shrink-0 items-center rounded-full px-5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold-400",
            t === current ? "bg-gold-400 text-navy-950" : "text-white/80 hover:bg-white/10 hover:text-white",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
