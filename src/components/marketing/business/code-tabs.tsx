"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type CodeTab = { id: string; label: string; language: string; code: string };

/** Code samples in accessible tabs (Radix: arrow keys move between languages). */
export function CodeTabs({ samples, label }: { samples: CodeTab[]; label: string }) {
  return (
    <Tabs defaultValue={samples[0]?.id} className="min-w-0 gap-0 overflow-hidden rounded-[24px] bg-navy-950">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2">
        <TabsList aria-label={label} variant="line" className="h-auto flex-wrap justify-start gap-1 bg-transparent p-0">
          {samples.map((s) => (
            <TabsTrigger
              key={s.id}
              value={s.id}
              className="h-9 flex-none rounded-full px-4 text-sm text-white/70 after:hidden hover:text-white focus-visible:ring-2 focus-visible:ring-blue-500 data-[state=active]:bg-white/10 data-[state=active]:text-white"
            >
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {samples.map((s) => (
        <TabsContent key={s.id} value={s.id} className="relative">
          <CopyButton text={s.code} label={`Copy ${s.label} sample`} />
          <CodeBlock code={s.code} language={s.language} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

/** A dark, horizontally scrollable code block. Focusable so keyboard users can scroll it. */
export function CodeBlock({ code, language, className }: { code: string; language: string; className?: string }) {
  return (
    <pre
      tabIndex={0}
      aria-label={`${language} code`}
      className={cn(
        "max-h-[560px] overflow-auto p-5 pr-14 font-mono text-[13px] leading-relaxed text-[#E6ECFA] outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset md:text-sm",
        className,
      )}
    >
      <code data-language={language}>{code}</code>
    </pre>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
      className="absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full bg-white/10 text-white transition-colors outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      <span className="sr-only">{copied ? "Copied" : label}</span>
    </button>
  );
}
