"use client";

import * as React from "react";
import Link from "next/link";
import { BellRing, Check, CheckCheck, ExternalLink } from "lucide-react";

import { EmptyState } from "@/components/empty-states/empty-state";
import { Button } from "@/components/ui/button";
import type { PortalId } from "@/lib/auth/roles";
import { markAllNotificationsRead, markNotificationRead } from "@/server/actions/notifications";
import type { InAppNotificationItem } from "@/server/notifications/inbox";

function notificationDate(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

export function NotificationCenter({
  portal,
  items: initialItems,
  isPreview,
  unavailable,
}: {
  portal: PortalId;
  items: InAppNotificationItem[];
  isPreview: boolean;
  unavailable: boolean;
}) {
  const [items, setItems] = React.useState(initialItems);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const unreadCount = items.filter((item) => !item.readAt).length;

  const markRead = async (id: string) => {
    setError("");
    try {
      const result = await markNotificationRead(portal, id);
      if (!result.ok) {
        setError("We couldn't update this notification. Try again.");
        return;
      }
      setItems((current) =>
        current.map((item) => (item.id === id && !item.readAt ? { ...item, readAt: new Date().toISOString() } : item)),
      );
    } catch {
      setError("We couldn't update this notification. Try again.");
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await markAllNotificationsRead(portal);
      if (!result.ok) {
        setError("We couldn't mark all notifications as read. Try again.");
        return;
      }
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => (item.readAt ? item : { ...item, readAt: now })));
    } catch {
      setError("We couldn't mark all notifications as read. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (unavailable) {
    return (
      <EmptyState
        variant="500"
        title="Notifications aren't available right now"
        description="Your account is safe. Try again shortly."
      />
    );
  }

  if (isPreview) {
    return (
      <EmptyState
        variant="no-notifications"
        title="Sign in to see your notifications"
        description="This local preview has no account inbox. Sign in when account services are connected."
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4">
      <header className="flex flex-col gap-3 rounded-3xl border bg-card p-5 shadow-soft sm:flex-row sm:items-center sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-title font-bold">Your notifications</h2>
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}` : "You're all caught up."}
          </p>
        </div>
        {unreadCount ? (
          <Button type="button" variant="outline" onClick={markAllRead} loading={busy}>
            <CheckCheck aria-hidden /> Mark all read
          </Button>
        ) : null}
      </header>

      {error ? (
        <p className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {items.length ? (
        <ul className="flex flex-col gap-3" aria-label="Notifications">
          {items.map((item) => (
            <li key={item.id}>
              <article
                className={`relative rounded-2xl border bg-card p-4 sm:p-5 ${item.readAt ? "" : "border-blue-700/35"}`}
              >
                {!item.readAt ? (
                  <span className="absolute top-5 right-5 size-2 rounded-full bg-blue-700" aria-label="Unread" />
                ) : null}
                <p className="pr-7 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {item.eventType.replace(/[._]/g, " ")}
                </p>
                <h3 className="mt-2 font-display text-base font-bold">{item.title}</h3>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{item.body}</p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                    {notificationDate(item.createdAt)}
                  </time>
                  <Link
                    href={item.deepLink}
                    className="inline-flex min-h-9 items-center gap-1 rounded-md text-sm font-semibold text-blue-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    View update <ExternalLink className="size-3.5" aria-hidden />
                  </Link>
                  {!item.readAt ? (
                    <button
                      type="button"
                      className="inline-flex min-h-9 items-center gap-1 rounded-md text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      onClick={() => void markRead(item.id)}
                    >
                      <Check className="size-3.5" aria-hidden /> Mark read
                    </button>
                  ) : null}
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          variant="no-notifications"
          title="No notifications yet"
          description="Shipment, payment and account updates will appear here."
        />
      )}
    </div>
  );
}
