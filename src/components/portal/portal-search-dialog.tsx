"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { PackageSearch } from "lucide-react";

import type { NavItem } from "@/lib/auth/navigation";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { NAV_ICONS } from "@/components/portal/nav-icons";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export function PortalSearchDialog({
  open,
  onOpenChange,
  items,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: NavItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const trackingId = normaliseTrackingId(query);
  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  };
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Find a page or tracking ID"
      description="Type a page name, or paste a JMS tracking ID."
    >
      <CommandInput value={query} onValueChange={setQuery} placeholder="Type a page name or tracking ID" />
      <CommandList className="max-h-[min(60svh,420px)] pb-2">
        <CommandEmpty>No page matches. Tracking IDs look like JMS-NG-NG-000431.</CommandEmpty>
        {trackingId ? (
          <CommandGroup heading="Tracking">
            <CommandItem value={`track ${trackingId} ${query}`} onSelect={() => go(`/track/${trackingId}`)}>
              <PackageSearch aria-hidden /> Track {trackingId}
            </CommandItem>
          </CommandGroup>
        ) : null}
        <CommandGroup heading="Pages">
          {items.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            return (
              <CommandItem key={item.href} value={`${item.label} ${item.href}`} onSelect={() => go(item.href)}>
                <Icon aria-hidden /> {item.label}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
