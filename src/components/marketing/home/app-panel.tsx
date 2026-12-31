"use client";

import * as React from "react";
import Image from "next/image";

import { useWords } from "@/components/marketing/words";
import { APP_FEATURES } from "@/content/home";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/components/marketing/horizon/use-media";

/**
 * The app section: one photograph that fills one screen, with the words on its quiet side
 * and the four things the app does along the bottom. They take turns by themselves: a white
 * card glides from one to the next, and each sends its own message to the phone. Pointing at
 * one, or reaching it with the keyboard, holds it there.
 */
const TURN_MS = 4600;

export function AppPanel({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [active, setActive] = React.useState(0);
  const [held, setHeld] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.3 });
    seen.observe(host.current!);
    return () => seen.disconnect();
  }, []);
  const running = visible && !held && !reduced;
  React.useEffect(() => {
    if (!running) return;
    const turn = setTimeout(() => setActive((n) => (n + 1) % APP_FEATURES.length), TURN_MS);
    return () => clearTimeout(turn);
  }, [running, active]);
  const { card, icon: Icon } = APP_FEATURES[active]!;
  const t = useWords();

  return (
    <div
      ref={host}
      className="relative isolate flex flex-col overflow-hidden rounded-[28px] bg-navy-950 text-white lg:h-[calc(100svh-32px)] lg:max-h-[920px] lg:min-h-[620px] lg:rounded-[32px]"
    >
      <div className="relative -z-10 h-[44svh] min-h-[300px] shrink-0 lg:absolute lg:inset-0 lg:h-auto">
        <Image
          src="/images/hero/golden-route-on-a-smartphone-map.jpg"
          alt="A customer following a parcel's route on a phone, with the parcel on their lap"
          fill
          sizes="100vw"
          quality={72}
          className="object-cover object-[69%_20%] lg:object-[60%_24%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(0deg,var(--navy-950)_0%,rgba(6,18,46,0)_42%)] lg:bg-[linear-gradient(90deg,rgba(6,18,46,0.96)_0%,rgba(6,18,46,0.86)_34%,rgba(6,18,46,0)_68%)]"
        />
        {/* The message this feature sends. Decorative: the list below says the same. */}
        <div
          key={active}
          aria-hidden
          className="app-card absolute right-4 bottom-6 left-4 flex items-center gap-3.5 rounded-[22px] bg-white p-3.5 text-slate-900 shadow-lift sm:left-auto sm:w-[350px] lg:right-10 lg:bottom-[212px]"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-blue-700 text-gold-400">
            <Icon className="size-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-3">
              <span className="truncate font-display font-bold">{card.title}</span>
              <span className="shrink-0 text-xs text-slate-600">JMS, now</span>
            </span>
            <span className="block text-sm leading-snug text-slate-600">{card.body}</span>
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-center px-6 pt-2 pb-8 md:px-10 lg:max-w-[62%] lg:px-12 lg:pt-20 lg:pb-6">
        {children}
      </div>

      {/* Its own navy on a phone, where this section is taller than the height guessed for it before
          it comes near (marketing.css): contrast checkers then see what is really behind the words. */}
      <div className="app-features relative isolate mx-3 mb-3 shrink-0 max-lg:bg-navy-950" data-active={active}>
        {/* One white card for all four. It only ever moves, so it stays smooth on a slow phone. */}
        <span aria-hidden className="app-glider absolute top-0 left-0 rounded-[22px] bg-white shadow-lift" />
        <ul
          onMouseLeave={() => setHeld(false)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
          }}
          className="grid auto-rows-fr grid-cols-2 gap-[var(--gap)] lg:grid-cols-4"
        >
          {APP_FEATURES.map((f, i) => {
            const on = i === active;
            const choose = () => {
              setActive(i);
              setHeld(true);
            };
            return (
              <li key={f.title} className="relative">
                <span
                  aria-hidden
                  className="absolute inset-0 -z-10 rounded-[22px] bg-white/10 ring-1 ring-white/15 ring-inset lg:bg-navy-950/70 lg:backdrop-blur-md"
                />
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={choose}
                  onMouseEnter={choose}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && choose()}
                  className={cn(
                    "relative flex h-full w-full flex-col items-start gap-3 rounded-[22px] p-4 text-left transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-gold-400 lg:flex-row lg:gap-3.5 lg:p-5",
                    on && "text-slate-900",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-[14px] transition-colors duration-300",
                      on ? "bg-blue-700 text-gold-400" : "bg-white/10 text-white",
                    )}
                  >
                    <f.icon strokeWidth={2} className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[17px] leading-tight font-bold tracking-[-0.01em]">
                      {t(f.title)}
                    </span>
                    <span
                      className={cn(
                        "mt-1 block text-sm leading-snug transition-colors duration-300",
                        on ? "text-slate-600" : "text-white/80",
                      )}
                    >
                      {t(f.body)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
