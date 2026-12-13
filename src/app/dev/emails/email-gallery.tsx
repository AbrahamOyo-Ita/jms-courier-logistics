"use client";

import * as React from "react";
import { Download, Mail, Moon, Search, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EmailTheme } from "@/emails/types";

export type EmailGalleryItem = {
  id: string;
  group: string;
  label: string;
  subject: string;
  previewText: string;
};

export function EmailGallery({ templates }: { templates: EmailGalleryItem[] }) {
  const [selectedId, setSelectedId] = React.useState(templates[0]?.id ?? "");
  const [theme, setTheme] = React.useState<EmailTheme>("light");
  const [query, setQuery] = React.useState("");
  const selected = templates.find((template) => template.id === selectedId) ?? templates[0];
  const groups = React.useMemo(() => [...new Set(templates.map((template) => template.group))], [templates]);
  const filtered = (group: string) => templates.filter((template) => {
    const matchGroup = template.group === group;
    const matchQuery = `${template.id} ${template.label} ${template.subject}`.toLowerCase().includes(query.toLowerCase());
    return matchGroup && matchQuery;
  });

  const previewUrl = selected
    ? `/api/dev/emails/${encodeURIComponent(selected.id)}?theme=${theme}`
    : "about:blank";

  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-700 text-white"><Mail className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold">JMS email templates</h1>
            <p className="text-xs text-muted-foreground">{templates.length} event templates · preview data only · React Email</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
            aria-pressed={theme === "dark"}
          >
            {theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}
            {theme === "dark" ? "Light" : "Dark"} preview
          </Button>
          {selected ? (
            <Button asChild variant="outline" size="sm">
              <a href={previewUrl} target="_blank" rel="noreferrer"><Download aria-hidden /> Open HTML</a>
            </Button>
          ) : null}
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-4 px-3 py-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:px-5">
        <aside className="flex max-h-[calc(100svh-100px)] min-h-72 flex-col overflow-hidden rounded-2xl border bg-card lg:sticky lg:top-[84px]">
          <div className="border-b p-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search templates" aria-label="Search email templates" className="pl-9" />
            </label>
          </div>
          <nav aria-label="Email templates" className="min-h-0 flex-1 overflow-y-auto p-2">
            {groups.map((group) => {
              const items = filtered(group);
              if (!items.length) return null;
              return (
                <details key={group} open className="mb-1">
                  <summary className="cursor-pointer rounded-lg px-2 py-2 text-xs font-bold tracking-wide text-muted-foreground uppercase hover:bg-muted/60">
                    {group} <span className="ml-1 font-mono">{items.length}</span>
                  </summary>
                  <ul className="flex flex-col gap-1 pb-2">
                    {items.map((template) => (
                      <li key={template.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(template.id)}
                          aria-current={selected?.id === template.id ? "page" : undefined}
                          className={cn(
                            "flex w-full flex-col gap-1 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent",
                            selected?.id === template.id && "bg-accent text-accent-foreground",
                          )}
                        >
                          <span className="font-medium">{template.label}</span>
                          <span className="truncate text-xs text-muted-foreground">{template.id}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
            {templates.filter((template) => `${template.id} ${template.label} ${template.subject}`.toLowerCase().includes(query.toLowerCase())).length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">No email templates match that search.</p>
            ) : null}
          </nav>
        </aside>

        <section className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          {selected ? (
            <>
              <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                <div className="min-w-0">
                  <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">{selected.group}</p>
                  <h2 className="mt-1 font-display text-lg font-bold">{selected.label}</h2>
                  <p className="mt-1 break-words text-sm text-muted-foreground"><span className="font-semibold text-foreground">Subject:</span> {selected.subject}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{selected.previewText}</p>
                </div>
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-navy-900">
                  {theme === "dark" ? <Moon className="size-3" aria-hidden /> : <Sun className="size-3" aria-hidden />}
                  {theme} mode
                </span>
              </div>
              <iframe
                key={`${selected.id}-${theme}`}
                title={`${selected.label} email preview, ${theme} theme`}
                src={previewUrl}
                className="block h-[min(1100px,calc(100svh-250px))] min-h-[700px] w-full bg-slate-50"
                loading="lazy"
                sandbox="allow-same-origin"
              />
            </>
          ) : (
            <div className="grid min-h-96 place-items-center p-8 text-center text-muted-foreground">No template selected.</div>
          )}
        </section>
      </div>
    </main>
  );
}
