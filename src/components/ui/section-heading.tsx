import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Splits `text` so that any phrase in `highlight` can be styled on its own.
 * Matching is case-sensitive and phrase-based, so "on time" matches only that phrase.
 */
export function highlightPhrases(text: string, highlight: readonly string[] = []) {
  const phrases = highlight.filter(Boolean);
  if (phrases.length === 0) return [{ text, highlighted: false }];
  const escaped = phrases.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "g");
  return text
    .split(re)
    .filter((part) => part.length > 0)
    .map((part) => ({ text: part, highlighted: phrases.includes(part) }));
}

type SectionHeadingProps = {
  /** What the section is, in a word or two. Sits above the title. */
  label?: string;
  title: string;
  description?: React.ReactNode;
  tone?: "light" | "dark";
  /** `wide` spans the page; `stack` is for a narrow column beside other content. */
  layout?: "wide" | "stack";
  as?: "h1" | "h2" | "h3";
  /** id for the heading element, so a section can point aria-labelledby at it. */
  headingId?: string;
  className?: string;
  /** Sits under the text (buttons, a badge). */
  actions?: React.ReactNode;
};

/**
 * Section heading of the public site. Everything in it starts on the page's left edge: the
 * title, which has room to stay on two lines on a large screen, then the text, then the
 * buttons. `tone="dark"` is for any field with white text.
 */
function SectionHeading({
  label,
  title,
  description,
  tone = "light",
  layout = "wide",
  as: Heading = "h2",
  headingId,
  className,
  actions,
}: SectionHeadingProps) {
  const quiet = tone === "dark" ? "text-white/80" : "text-slate-600";
  return (
    <div data-slot="section-heading" className={cn("flex flex-col items-start gap-5", className)}>
      {label ? <p className={cn("text-[15px] font-medium", quiet)}>{label}</p> : null}
      <Heading
        id={headingId}
        className={cn(
          "rise-in font-extrabold text-balance",
          layout === "wide" ? "max-w-[30ch] text-headline" : "text-column",
          tone === "dark" ? "text-white" : "text-slate-900",
        )}
      >
        {title}
      </Heading>
      {description ? (
        <div className={cn("max-w-[62ch] text-base leading-relaxed md:text-lg", quiet)}>{description}</div>
      ) : null}
      {actions ? <div className="mt-2">{actions}</div> : null}
    </div>
  );
}

export { SectionHeading };
