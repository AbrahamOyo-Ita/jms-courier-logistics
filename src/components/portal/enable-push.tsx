"use client";

import * as React from "react";
import { BellRing } from "lucide-react";

import { Button } from "@/components/ui/button";

function vapidBytes(key: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (key.length % 4)) % 4);
  const raw = atob((key + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export function EnablePush() {
  const [state, setState] = React.useState<"idle" | "working" | "on" | "denied" | "unsupported" | "error">("idle");
  React.useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("unsupported");
      return;
    }
    if (Notification.permission === "denied") setState("denied");
    void navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (subscription) setState("on");
      })
      .catch(() => undefined);
  }, []);

  async function enable() {
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) {
      setState("error");
      return;
    }
    setState("working");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidBytes(key),
      });
      const result = await fetch("/api/push/subscriptions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(subscription),
      });
      if (!result.ok) throw new Error("save failed");
      setState("on");
    } catch {
      setState("error");
    }
  }

  return (
    <section className="rounded-[24px] border bg-card p-5 shadow-sm" aria-label="Push notifications">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-700/10 text-blue-700 dark:text-highlight">
          <BellRing className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold">Updates on this device</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Get shipment updates even when JMS is closed. We’ll ask your device for permission only when you turn this
            on.
          </p>
          {state === "idle" || state === "error" ? (
            <Button className="mt-4" onClick={enable}>
              Turn on push updates
            </Button>
          ) : null}
          {state === "working" ? (
            <p className="mt-3 text-sm" role="status">
              Connecting this device…
            </p>
          ) : null}
          {state === "on" ? (
            <p className="mt-3 text-sm text-success" role="status">
              Push updates are on for this device.
            </p>
          ) : null}
          {state === "denied" ? (
            <p className="mt-3 text-sm" role="status">
              Notifications are blocked in your device settings. SMS and email updates still work.
            </p>
          ) : null}
          {state === "unsupported" ? (
            <p className="mt-3 text-sm" role="status">
              Push is unavailable here. On iPhone, add JMS to your Home Screen from Safari, then open the installed app.
            </p>
          ) : null}
          {state === "error" ? (
            <p className="mt-2 text-sm text-danger" role="alert">
              We couldn’t connect this device. Try again later.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
