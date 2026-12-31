"use client";

import { ArrowUp } from "lucide-react";
import { useWords } from "@/components/marketing/words";

export function BackToTop() {
  const t = useWords();
  return (
    <button
      type="button"
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 px-4 text-sm font-medium text-white transition-colors outline-none hover:bg-white hover:text-navy-950 focus-visible:ring-2 focus-visible:ring-white"
    >
      {t("Back to top")}
      <ArrowUp aria-hidden className="size-4" />
    </button>
  );
}
