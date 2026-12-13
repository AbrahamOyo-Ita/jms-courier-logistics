"use client";

import * as React from "react";
import { BellRing, BellOff, CircleCheck, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PortalId } from "@/lib/auth/roles";

type PushState = "checking" | "unsupported" | "unavailable" | "ready" | "active" | "blocked";

function decodeApplicationServerKey(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const decoded = atob(padded);
  const bytes = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) bytes[index] = decoded.charCodeAt(index);
  return bytes;
}

async function isRegisteredForAccount(endpoint: string): Promise<boolean> {
  const response = await fetch("/api/notifications/push-subscriptions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ action: "status", endpoint }),
  });
  const result = (await response.json().catch(() => null)) as { active?: boolean; error?: string } | null;
  if (!response.ok || typeof result?.active !== "boolean") {
    throw new Error(result?.error ?? "We couldn't check this device's push settings.");
  }
  return result.active;
}

export function PushSubscriptionControl({ portal, localOnly }: { portal: PortalId; localOnly: boolean }) {
  const [state, setState] = React.useState<PushState>("checking");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const [isIos, setIsIos] = React.useState(false);
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  React.useEffect(() => {
    setIsIos(/iPhone|iPad|iPod/i.test(navigator.userAgent));
    if (localOnly) {
      setState("unavailable");
      setMessage("Sign in to an account to register this device for push notifications.");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setState("unsupported");
      setMessage("This browser does not support Web Push notifications.");
      return;
    }
    if (!publicKey) {
      setState("unavailable");
      setMessage("Web Push is not configured for this deployment yet.");
      return;
    }

    let active = true;
    navigator.serviceWorker
      .getRegistration()
      .then(async (registration) => {
        if (!active) return;
        if (!registration) {
          setState("ready");
          setMessage("The JMS service worker will register when this app is deployed over HTTPS.");
          return;
        }
        const subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          if (active) setState("ready");
          return;
        }
        const registered = await isRegisteredForAccount(subscription.endpoint);
        if (active) {
          setState(registered ? "active" : "ready");
          if (!registered) {
            setMessage(
              "A browser subscription exists but isn't linked to this JMS account. If it belongs to another account, remove it there before enabling push here.",
            );
          }
        }
      })
      .catch(() => {
        if (active) {
          setState("unavailable");
          setMessage("We couldn't check this device's push settings.");
        }
      });

    return () => {
      active = false;
    };
  }, [localOnly, publicKey]);

  const enable = async () => {
    if (!publicKey || localOnly) return;
    setBusy(true);
    setMessage("");
    try {
      if (Notification.permission === "denied") {
        setState("blocked");
        setMessage("Push is blocked in your browser settings. Allow notifications there, then try again.");
        return;
      }
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "ready");
        setMessage(
          permission === "denied"
            ? "Push is blocked in your browser settings."
            : "Allow notifications to receive JMS updates on this device.",
        );
        return;
      }

      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await registration.update().catch(() => undefined);
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeApplicationServerKey(publicKey) as BufferSource,
        }));
      const serialized = subscription.toJSON();
      if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys.auth) {
        throw new Error("This browser returned an incomplete push subscription.");
      }

      const response = await fetch("/api/notifications/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          portal,
          endpoint: serialized.endpoint,
          keys: serialized.keys,
          expirationTime: subscription.expirationTime,
        }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error ?? "We couldn't save this device's push subscription.");
      }
      setState("active");
      setMessage("Push is enabled for this device. You can remove it here at any time.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't enable push notifications.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) {
        setState("ready");
        setMessage("Push is already off on this device.");
        return;
      }
      const response = await fetch("/api/notifications/push-subscriptions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      if (!response.ok) throw new Error("We couldn't remove this device from your account. Try again.");
      await subscription.unsubscribe();
      setState("ready");
      setMessage("Push has been turned off on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't turn off push notifications.");
    } finally {
      setBusy(false);
    }
  };

  const active = state === "active";
  const unavailable = state === "unsupported" || state === "unavailable" || state === "blocked";

  return (
    <section aria-labelledby="push-device-heading" className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
          {active ? <CircleCheck className="size-5" aria-hidden /> : <Smartphone className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="push-device-heading" className="font-display text-base font-bold">
            This device
          </h3>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            Manage Web Push for this browser or installed JMS app. You can change push by update type above.
          </p>
          {isIos ? (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              On iPhone, push requires iOS 16.4+ and JMS added to your Home Screen.
            </p>
          ) : null}
          {message ? (
            <p className="mt-2 text-sm leading-5 text-muted-foreground" role="status" aria-live="polite">
              {message}
            </p>
          ) : null}
        </div>
        {active ? (
          <Button type="button" variant="outline" onClick={disable} loading={busy}>
            <BellOff aria-hidden /> Turn off on this device
          </Button>
        ) : (
          <Button
            type="button"
            onClick={enable}
            disabled={busy || localOnly || state === "checking" || unavailable}
            loading={busy}
          >
            <BellRing aria-hidden /> Enable push
          </Button>
        )}
      </div>
    </section>
  );
}
