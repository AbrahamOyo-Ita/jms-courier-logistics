"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, PackageSearch } from "lucide-react";

import { SEARCH_PAGES } from "@/lib/marketing/site-map";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useWords } from "@/components/marketing/words";

const GROUPS = [...new Set(SEARCH_PAGES.map((p) => p.group))];

/**
 * Site search (⌘K / Ctrl+K). Searches pages and help topics; a pasted tracking ID
 * jumps straight to its tracking page. Help articles are added in Phase 1B.
 */
export function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const t = useWords();
  const [query, setQuery] = React.useState("");
  const trackingId = normaliseTrackingId(query);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("Search JMS")}
      description={t("Search pages and help topics, or paste a tracking ID.")}
    >
      <CommandInput value={query} onValueChange={setQuery} placeholder={t("Search, or paste a tracking ID…")} />
      <CommandList className="max-h-[min(60svh,420px)]">
        <CommandEmpty>{t("No matches. Try “quote”, “Ghana” or a tracking ID like JMS-NG-NG-000431.")}</CommandEmpty>
        {trackingId ? (
          <>
            <CommandGroup heading="Tracking">
              <CommandItem value={`track ${trackingId} ${query}`} onSelect={() => go(`/track/${trackingId}`)}>
                <PackageSearch aria-hidden />
                <span>
                  {t("Track")} <span className="font-mono">{trackingId}</span>
                </span>
                <CornerDownLeft aria-hidden className="ml-auto opacity-60" />
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
          </>
        ) : null}
        {GROUPS.map((group) => (
          <CommandGroup key={group} heading={group}>
            {SEARCH_PAGES.filter((p) => p.group === group).map((p) => {
              const Icon = p.icon;
              return (
                <CommandItem
                  key={`${group}-${p.href}`}
                  value={`${t(p.label)} ${p.description ?? ""} ${(p.keywords ?? []).join(" ")}`}
                  onSelect={() => go(p.href)}
                >
                  {Icon ? <Icon aria-hidden /> : null}
                  <span>{t(p.label)}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
