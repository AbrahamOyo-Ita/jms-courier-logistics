"use client";

import * as React from "react";
import { BellRing, RotateCcw, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type PortalId } from "@/lib/auth/roles";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_GROUP_DEFINITIONS,
  isPreferenceRequired,
  normalizeNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";
import type { NotificationChannel } from "@/lib/notifications/templates";
import { saveNotificationPreferences } from "@/server/actions/notification-preferences";
import { PushSubscriptionControl } from "./push-subscription-control";

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  inApp: "In-app",
  push: "Push",
  sms: "SMS",
  email: "Email",
};

function localStorageKey(portal: PortalId) {
  return `jms.notification-preferences.${portal}`;
}

export function NotificationPreferencesForm({
  portal,
  portalLabel,
  initialPreferences,
  localOnly,
}: {
  portal: PortalId;
  portalLabel: string;
  initialPreferences: NotificationPreferences;
  localOnly: boolean;
}) {
  const [preferences, setPreferences] = React.useState(() => normalizeNotificationPreferences(initialPreferences));
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!localOnly) return;
    try {
      const stored = localStorage.getItem(localStorageKey(portal));
      if (stored) setPreferences(normalizeNotificationPreferences(JSON.parse(stored)));
    } catch {
      // Keep the validated server defaults when local storage is blocked or malformed.
    }
  }, [localOnly, portal]);

  const setChannel = (group: keyof NotificationPreferences, channel: NotificationChannel, enabled: boolean) => {
    if (isPreferenceRequired(group)) return;
    setPreferences((current) =>
      normalizeNotificationPreferences({
        ...current,
        [group]: { ...current[group], [channel]: enabled },
      }),
    );
    setStatus("");
    setError("");
  };

  const save = async () => {
    setSaving(true);
    setStatus("");
    setError("");
    try {
      const normalized = normalizeNotificationPreferences(preferences);
      localStorage.setItem(localStorageKey(portal), JSON.stringify(normalized));
      const result = await saveNotificationPreferences(portal, normalized);
      if (!result.ok) {
        setError(result.message ?? "We couldn't save these settings.");
        return;
      }
      if (result.preferences) setPreferences(result.preferences);
      setStatus(
        result.persistence === "device"
          ? "Saved on this device only. Account sync will be available after sign-in."
          : "Notification preferences saved to your JMS account.",
      );
    } catch {
      setError("We couldn't save these settings right now. Your changes remain on this device.");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setPreferences(normalizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES));
    setStatus("");
    setError("");
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-3 rounded-3xl border bg-card p-5 shadow-soft sm:flex-row sm:items-start sm:p-7">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div className="flex-1">
          <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">{portalLabel} settings</p>
          <h2 className="mt-1 font-display text-title font-bold">Notification preferences</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Choose where JMS sends each type of update. Security alerts, one-time codes, payment receipts and legal
            notices stay on.
          </p>
        </div>
      </header>

      {localOnly ? (
        <div
          className="flex items-start gap-3 rounded-2xl border border-gold-500/40 bg-gold-100 p-4 text-sm text-navy-900"
          role="status"
        >
          <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            This is a local dev preview. Changes can be saved on this device; sign-in and account sync are not
            configured here.
          </p>
        </div>
      ) : null}

      <PushSubscriptionControl portal={portal} localOnly={localOnly} />

      <div className="flex flex-col gap-3">
        {NOTIFICATION_GROUP_DEFINITIONS.map((group) => {
          const required = isPreferenceRequired(group.id);
          return (
            <section
              key={group.id}
              aria-labelledby={`pref-${group.id}`}
              className="rounded-2xl border bg-card p-4 sm:p-5"
            >
              <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 id={`pref-${group.id}`} className="font-display text-base font-bold">
                    {group.label}
                  </h3>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">{group.description}</p>
                </div>
                {required ? (
                  <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground sm:mt-0">
                    <ShieldCheck className="size-3.5" aria-hidden /> Required
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {NOTIFICATION_CHANNELS.map((channel) => {
                  const id = `${portal}-${group.id}-${channel}`;
                  const checked = preferences[group.id][channel];
                  return (
                    <label
                      key={channel}
                      htmlFor={id}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm",
                        checked ? "border-blue-700/25 bg-accent/60" : "border-border bg-background",
                        required && "cursor-not-allowed opacity-70",
                      )}
                    >
                      <input
                        id={id}
                        type="checkbox"
                        checked={checked}
                        disabled={required}
                        onChange={(event) => setChannel(group.id, channel, event.target.checked)}
                        className="size-4 accent-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                      <span>{CHANNEL_LABELS[channel]}</span>
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <footer className="sticky bottom-2 z-10 flex flex-col gap-3 rounded-2xl border bg-background/95 p-3 shadow-soft backdrop-blur-lg sm:flex-row sm:items-center sm:px-4">
        <div className="min-h-5 flex-1 text-sm" role={error ? "alert" : "status"} aria-live="polite">
          {error ? (
            <span className="text-danger">{error}</span>
          ) : status ? (
            <span className="text-muted-foreground">{status}</span>
          ) : null}
        </div>
        <Button type="button" variant="ghost" onClick={reset} disabled={saving}>
          <RotateCcw aria-hidden /> Reset defaults
        </Button>
        <Button type="button" onClick={save} loading={saving}>
          Save preferences
        </Button>
      </footer>
    </div>
  );
}
