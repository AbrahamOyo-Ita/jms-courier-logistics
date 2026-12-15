"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { markNotificationsRead } from "@/server/actions/tracking";

export type Notice = {
  id: string;
  title: string;
  body: string;
  href: string;
  created_at: string;
  read_at: string | null;
};

export function NotificationCentre({ initial }: { initial: Notice[] }) {
  const [items, setItems] = React.useState(initial);
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [busy, setBusy] = React.useState(false);
  const unread = items.filter((item) => !item.read_at).length;
  React.useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (unread) void nav.setAppBadge?.(unread).catch(() => undefined);
    else void nav.clearAppBadge?.().catch(() => undefined);
  }, [unread]);
  async function mark(ids?: string[]) {
    setBusy(true);
    const result = await markNotificationsRead(ids);
    if (result.ok) {
      const now = new Date().toISOString();
      setItems((current) =>
        current.map((item) => (!item.read_at && (!ids || ids.includes(item.id)) ? { ...item, read_at: now } : item)),
      );
    }
    setBusy(false);
  }
  const shown = filter === "unread" ? items.filter((item) => !item.read_at) : items;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-blue-700 uppercase">Stay in the loop</p>
          <h2 className="mt-1 font-display text-3xl font-bold">Notifications</h2>
          <p className="mt-1 text-sm text-muted-foreground">Updates on your shipments, in one place.</p>
        </div>
        {unread > 0 ? (
          <Button variant="outline" disabled={busy} onClick={() => void mark()}>
            <CheckCheck className="size-4" /> Mark all read
          </Button>
        ) : null}
      </header>
      <div className="flex gap-2 border-b pb-3" role="group" aria-label="Filter notifications">
        {(["all", "unread"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-full px-4 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-blue-500 ${filter === value ? "bg-blue-700 text-white" : "bg-card text-foreground hover:bg-accent"}`}
          >
            {value === "all" ? "All" : `Unread (${unread})`}
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="space-y-3">
          {shown.map((item) => (
            <li
              key={item.id}
              className={`rounded-[22px] border p-5 shadow-sm ${item.read_at ? "bg-card" : "border-blue-500/30 bg-blue-700/5"}`}
            >
              <div className="flex gap-3">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-blue-700/10 text-blue-700">
                  <Bell className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-display font-bold">{item.title}</h3>
                    <time dateTime={item.created_at} className="text-xs text-muted-foreground">
                      {new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(
                        new Date(item.created_at),
                      )}
                    </time>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
                  <div className="mt-3 flex items-center gap-4">
                    <Link
                      href={item.href}
                      className="text-sm font-semibold text-blue-700 underline-offset-2 hover:underline"
                    >
                      View shipment
                    </Link>
                    {!item.read_at ? (
                      <button
                        type="button"
                        disabled={busy}
                        className="text-sm text-muted-foreground underline-offset-2 hover:underline"
                        onClick={() => void mark([item.id])}
                      >
                        Mark read
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[24px] border bg-card px-6 py-14 text-center">
          <Bell className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <h3 className="mt-3 font-display text-lg font-bold">
            {filter === "unread" ? "You’re all caught up" : "No notifications yet"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">Shipment updates will appear here as they happen.</p>
        </div>
      )}
    </div>
  );
}
