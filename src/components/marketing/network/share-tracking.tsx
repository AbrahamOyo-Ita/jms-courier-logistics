"use client";

import * as React from "react";
import { Check, Link2, MessageCircle } from "lucide-react";

import { Section } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { useWords } from "@/components/marketing/words";

/** Sends the public tracking page to whoever is waiting for the parcel. */
export function ShareTracking({ trackingId }: { trackingId: string }) {
  const t = useWords();
  const [state, setState] = React.useState<"idle" | "copied" | "failed">("idle");
  const url = () => `${window.location.origin}/track/${trackingId}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setState("copied");
      window.setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("failed");
    }
  };

  return (
    <Section id="share" labelledBy="share-heading" tone="dark">
      <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
        <div className="flex flex-col gap-4">
          <h2 id="share-heading" className="text-display font-extrabold text-balance">
            {t("Someone waiting for this parcel?")}
          </h2>
          <p className="max-w-[52ch] text-lg leading-relaxed text-white/80">
            {t("Send them this page. They see the same progress you do, without names, addresses or phone numbers.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="gold" onClick={copy}>
            {state === "copied" ? <Check aria-hidden className="size-4" /> : <Link2 aria-hidden className="size-4" />}
            {state === "copied" ? t("Link copied") : t("Copy the link")}
          </Button>
          <Button asChild variant="glass">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Track parcel ${trackingId}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`Track parcel ${trackingId}: ${url()}`)}`;
              }}
            >
              <MessageCircle aria-hidden className="size-4" /> {t("Send on WhatsApp")}
            </a>
          </Button>
          <p role="status" className="basis-full text-sm text-white/80 empty:hidden">
            {state === "failed"
              ? t("Your browser blocked copying. Copy the address from the address bar instead.")
              : ""}
          </p>
        </div>
      </div>
    </Section>
  );
}
