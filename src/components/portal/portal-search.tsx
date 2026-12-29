"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Search } from "lucide-react";

import type { NavItem } from "@/lib/auth/navigation";

// The palette (cmdk + dialog) loads on first use, not with every portal page.
const PortalSearchDialog = dynamic(() => import("./portal-search-dialog").then((m) => m.PortalSearchDialog), {
  ssr: false,
});

/** Header search: jump to any page in this portal, or paste a tracking ID. Also Ctrl/⌘ + K. */
export function PortalSearch({ items }: { items: NavItem[] }) {
  const [open, setOpen] = React.useState(false);
  const [used, setUsed] = React.useState(false);
  const show = React.useCallback((next: boolean) => {
    if (next) setUsed(true);
    setOpen(next);
  }, []);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setUsed(true);
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => show(true)}
        aria-haspopup="dialog"
        className="hidden size-10 shrink-0 items-center justify-center gap-3 rounded-full border bg-canvas text-sm text-muted-foreground transition-colors hover:border-blue-500 sm:flex lg:h-11 lg:w-72 lg:justify-between lg:px-4 xl:w-80"
      >
        <span className="sr-only lg:not-sr-only">Find a page or tracking ID</span>
        <Search className="size-[1.15rem] shrink-0" aria-hidden />
      </button>
      {used ? <PortalSearchDialog open={open} onOpenChange={show} items={items} /> : null}
    </>
  );
}
