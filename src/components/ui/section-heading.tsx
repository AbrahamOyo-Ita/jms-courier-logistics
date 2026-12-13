import * as React from "react";

import { cn } from "@/lib/utils";
import { Eyebrow } from "@/components/ui/eyebrow";

/**
 * Splits `text` so that any phrase in `highlight` is wrapped in a <mark>-like span.
 * Matching is case-sensitive and phrase-based, so "on time" highlights only that phrase.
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
  eyebrow?: string;
  title: string;
  /** Phrases inside `title` to colour in the highlight blue. */
  highlight?: readonly string[];
  description?: React.ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
  as?: "h1" | "h2" | "h3";
  /** id for the heading element, so a section can point aria-labelledby at it. */
  headingId?: string;
  size?: "display" | "title";
  className?: string;
  actions?: React.ReactNode;
};

function SectionHeading({
  eyebrow,
  title,
  highlight,
  description,
  align = "left",
  tone = "light",
  as: Heading = "h2",
  headingId,
  size = "display",
  className,
  actions,
}: SectionHeadingProps) {
  const parts = highlightPhrases(title, highlight);
  return (
    <div
      data-slot="section-heading"
      className={cn("flex flex-col gap-4", align === "center" && "items-center text-center", className)}
    >
      {eyebrow ? <Eyebrow tone={tone === "dark" ? "dark" : "light"}>{eyebrow}</Eyebrow> : null}
      <Heading
        id={headingId}
        className={cn(
          "max-w-[22ch] font-bold text-balance",
          size === "display" ? "text-display" : "text-title",
          tone === "dark" ? "text-white" : "text-foreground",
          align === "center" && "mx-auto",
        )}
      >
        {parts.map((p, i) =>
          p.highlighted ? (
            <span key={i} className={tone === "dark" ? "text-gold-400" : "text-highlight"}>
              {p.text}
            </span>
          ) : (
            <React.Fragment key={i}>{p.text}</React.Fragment>
          ),
        )}
      </Heading>
      {description ? (
        <div
          className={cn(
            "max-w-2xl text-base leading-relaxed md:text-lg",
            tone === "dark" ? "text-white/75" : "text-muted-foreground",
          )}
        >
          {description}
        </div>
      ) : null}
      {actions ? <div className="mt-2 flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  );
}

export { SectionHeading };
