"use client";

import * as React from "react";
import { Check, Link2, Mail, MessageCircle, Share2 } from "lucide-react";

import { shareLinks } from "./share";
import { useWords } from "@/components/marketing/words";

const ICONS = { whatsapp: MessageCircle, email: Mail } as const;

/**
 * Share an article: the native share sheet where the Web Share API exists (most phones),
 * copy link, and plain share URLs that work without JavaScript.
 */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const t = useWords();
  const [canShare, setCanShare] = React.useState(false);
  const [copied, setCopied] = React.useState<"ok" | "error" | null>(null);

  React.useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      setCopied("error");
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      // Cancelled by the user, or blocked: nothing to do.
    }
  };

  const pill =
    "inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-100 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-blue-500/40 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none";

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-slate-600">{t("Share this guide")}</p>
      <div className="flex flex-wrap gap-2">
        {canShare ? (
          <button type="button" onClick={nativeShare} className={pill}>
            <Share2 aria-hidden className="size-4" />
            {t("Share")}
          </button>
        ) : null}
        <button type="button" onClick={copy} className={pill}>
          {copied === "ok" ? (
            <Check aria-hidden className="size-4 text-[#0f6b32]" />
          ) : (
            <Link2 aria-hidden className="size-4" />
          )}
          {t("Copy link")}
        </button>
        {shareLinks(url, title).map((l) => {
          const Icon = l.id in ICONS ? ICONS[l.id as keyof typeof ICONS] : null;
          return (
            <a
              key={l.id}
              href={l.href}
              target={l.id === "email" ? undefined : "_blank"}
              rel={l.id === "email" ? undefined : "noopener noreferrer"}
              className={pill}
            >
              {Icon ? <Icon aria-hidden className="size-4" /> : null}
              {l.label}
              {l.id === "email" ? null : <span className="sr-only"> (opens in a new tab)</span>}
            </a>
          );
        })}
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-slate-600">
        {copied === "ok"
          ? t("Link copied.")
          : copied === "error"
            ? t("Could not copy. Copy the address from your browser.")
            : ""}
      </p>
    </div>
  );
}
