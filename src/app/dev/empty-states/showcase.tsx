import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyStateIllustration } from "@/components/empty-states/illustrations";
import { EMPTY_STATE_CATALOG, EMPTY_STATE_GROUPS, type EmptyStateSize } from "@/components/empty-states/catalog";

const SIZES: EmptyStateSize[] = [160, 240, 320];

export function EmptyStatesGallery() {
  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <div>
            <p className="font-display text-lg font-bold">JMS empty states</p>
            <p className="text-xs text-muted-foreground">{EMPTY_STATE_CATALOG.length} variants · inline SVG · light/dark · 160/240/320 px</p>
          </div>
          <Button asChild variant="outline" size="sm" className="ml-auto">
            <Link href="/dev/ui">Component library</Link>
          </Button>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-8">
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          Every illustration is rendered as local SVG. Dark samples use portal-safe CSS variables. System settings
          that reduce motion show a still frame; the title and description stay available to assistive technology.
        </p>
        {EMPTY_STATE_GROUPS.map((group) => {
          const variants = EMPTY_STATE_CATALOG.filter((item) => item.group === group);
          return (
            <section key={group} aria-labelledby={`group-${slug(group)}`} className="flex flex-col gap-5">
              <div className="flex items-end justify-between border-b pb-3">
                <h2 id={`group-${slug(group)}`} className="text-title font-bold">{group}</h2>
                <span className="font-mono text-xs text-muted-foreground">{variants.length} states</span>
              </div>
              <div className="grid gap-5 xl:grid-cols-2">
                {variants.map((definition) => (
                  <article key={definition.variant} className="min-w-0 rounded-3xl border bg-card p-4 shadow-soft sm:p-5">
                    <div className="mb-4 flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-lg font-bold">{definition.title}</h3>
                        <p className="mt-1 text-sm leading-5 text-muted-foreground">{definition.description}</p>
                      </div>
                      <code className="shrink-0 rounded-lg bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">
                        {definition.variant}
                      </code>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <ThemeSamples variant={definition.variant} theme="light" />
                      <ThemeSamples variant={definition.variant} theme="dark" />
                    </div>
                    {definition.action ? (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Primary action: <span className="font-medium text-foreground">{definition.action.label}</span>
                        {definition.secondaryAction ? (
                          <> · Secondary: <span className="font-medium text-foreground">{definition.secondaryAction.label}</span></>
                        ) : null}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}

function ThemeSamples({ variant, theme }: { variant: (typeof EMPTY_STATE_CATALOG)[number]["variant"]; theme: "light" | "dark" }) {
  return (
    <div className={theme === "dark" ? "dark rounded-2xl" : undefined}>
      <div className={`rounded-2xl border p-3 ${theme === "dark" ? "border-navy-900 bg-navy-900 text-white" : "bg-slate-50"}`}>
        <p className={`mb-2 text-[10px] font-bold tracking-[0.14em] uppercase ${theme === "dark" ? "text-gold-400" : "text-muted-foreground"}`}>
          {theme} mode
        </p>
        <div className="grid grid-cols-3 items-end gap-1">
          {SIZES.map((size) => (
            <figure key={size} className="flex min-w-0 flex-col items-center gap-1 rounded-lg bg-card/50 px-1 pt-2 pb-1">
              <EmptyStateIllustration variant={variant} size={size} className="h-auto max-w-full" />
              <figcaption className="font-mono text-[10px] text-muted-foreground">{size}px</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
