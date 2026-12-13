"use client";

import * as React from "react";
import { BellRing, Download, PlusSquare, Share, SquareCheckBig, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { isDismissalActive, readDismissedAt, rememberDismissal } from "@/lib/pwa/platform";
import { usePwa } from "@/components/pwa/pwa-provider";
import { Button, type ButtonProps } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { ResponsiveSheet } from "@/components/ui/responsive-sheet";

/** Seconds of engagement before the automatic install banner appears. Never on first paint. */
const SHOW_AFTER_MS = 20_000;

/**
 * Automatic, dismissible install banner. Android/desktop: uses the captured
 * `beforeinstallprompt`. iOS: opens the Add to Home Screen guide. Dismissal is
 * remembered for 14 days.
 */
export function InstallPrompt({ className }: { className?: string }) {
  const { standalone, canPromptInstall, ios, install } = usePwa();
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (standalone || !(canPromptInstall || ios)) {
      setVisible(false);
      return;
    }
    if (isDismissalActive(readDismissedAt(localStorage), Date.now())) return;
    const t = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [standalone, canPromptInstall, ios]);

  const dismiss = () => {
    rememberDismissal(localStorage);
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible ? (
        <motion.aside
          role="dialog"
          aria-label="Install the JMS app"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "fixed inset-x-3 bottom-[calc(var(--install-offset,0px)+var(--safe-bottom)+12px)] z-40 mx-auto max-w-md rounded-3xl border bg-card p-4 shadow-lift sm:right-4 sm:left-auto",
            className,
          )}
        >
          <div className="flex gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-blue-700 text-white">
              <Download className="size-5" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-display font-semibold">Install the JMS app</p>
              <p className="text-sm text-muted-foreground">
                Track parcels from your home screen, get delivery updates and keep working offline.
              </p>
            </div>
            <IconButton label="Not now" variant="ghost" size="sm" onClick={dismiss} className="-mt-1 -mr-1">
              <X />
            </IconButton>
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" size="sm" onClick={dismiss} className="flex-1">
              Not now
            </Button>
            <Button
              size="sm"
              className="flex-1"
              onClick={async () => {
                const outcome = await install();
                if (outcome !== "ios-guide") setVisible(false);
                if (outcome === "dismissed") rememberDismissal(localStorage);
              }}
            >
              {ios ? "Show me how" : "Install"}
            </Button>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

/** Explicit "Install the JMS app" button (footer, app section, settings). */
export function InstallAppButton({ children = "Install the JMS app", ...props }: ButtonProps) {
  const { standalone, install } = usePwa();
  if (standalone) return null;
  return (
    <Button
      {...props}
      onClick={async () => {
        const outcome = await install();
        if (outcome === "unavailable") {
          toast("Install from your browser menu", {
            description:
              "Open your browser's menu and choose “Install app” or “Add to Home screen”. If JMS is already installed, open it from your apps.",
          });
        }
      }}
    >
      {children}
    </Button>
  );
}

const IOS_STEPS = [
  {
    icon: Share,
    title: "Tap the Share button",
    body: "In Safari it is the square with an arrow, at the bottom of the screen (top on iPad).",
  },
  {
    icon: PlusSquare,
    title: "Choose “Add to Home Screen”",
    body: "Scroll down the list of actions if you don't see it straight away.",
  },
  {
    icon: SquareCheckBig,
    title: "Tap “Add”",
    body: "JMS appears on your Home Screen. Open it from there to use it as an app.",
  },
];

/** Bottom sheet with illustrated Add to Home Screen steps, shown on iOS. */
export function IosInstallGuide() {
  const { iosGuideOpen, setIosGuideOpen, iosSafari } = usePwa();
  return (
    <ResponsiveSheet
      open={iosGuideOpen}
      onOpenChange={(open) => {
        setIosGuideOpen(open);
        if (!open) rememberDismissal(localStorage);
      }}
      title="Install JMS on your iPhone"
      description="iPhone and iPad install web apps from the Share menu. It takes three taps."
      footer={
        <Button onClick={() => setIosGuideOpen(false)} className="w-full">
          Got it
        </Button>
      }
    >
      {!iosSafari ? (
        <p className="mb-4 rounded-xl bg-gold-100 p-3 text-sm text-[#6b3f00]">
          If you don&apos;t see “Add to Home Screen”, open this page in <strong>Safari</strong> and try again.
        </p>
      ) : null}
      <ol className="flex flex-col gap-4">
        {IOS_STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-accent text-blue-700 dark:text-accent-foreground">
              <s.icon className="size-6" aria-hidden />
              <span className="absolute -top-1.5 -left-1.5 grid size-6 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white">
                {i + 1}
              </span>
            </span>
            <span className="flex flex-col gap-0.5 pt-1">
              <span className="font-medium">{s.title}</span>
              <span className="text-sm text-muted-foreground">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-5 flex gap-2 rounded-xl border p-3 text-sm text-muted-foreground">
        <BellRing className="mt-0.5 size-4 shrink-0 text-blue-500" aria-hidden />
        On iPhone, delivery notifications only work after JMS is added to your Home Screen (iOS 16.4 or later).
      </p>
    </ResponsiveSheet>
  );
}
