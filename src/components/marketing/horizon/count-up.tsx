"use client";

import * as React from "react";

import { useReducedMotion } from "./use-media";

/** A digit counts every step up to here. Beyond it, it only goes round a few times. */
const EVERY_STEP = 40;
const TURNS = [3, 2, 1];
const DURATION = 2800;

/**
 * The way of one digit through its strip. `turns` is how often it changes: 10.07 times for the
 * hundreds of 1,007. Like a real counter, a digit waits and then turns while the one to its
 * right comes round, so the number on show never runs ahead of the count.
 */
function turnsOf(steps: number, turns: number): Keyframe[] {
  const at = (n: number) => `0 ${(-100 * n) / (steps + 1)}%`;
  if (steps !== Math.floor(turns) || steps === turns) return [{ translate: at(0) }, { translate: at(steps) }];
  return [
    { translate: at(0), offset: 0 },
    ...Array.from({ length: steps }, (_, n) => [
      { translate: at(n), offset: (n + 0.65) / turns },
      { translate: at(n + 1), offset: (n + 1) / turns },
    ]).flat(),
    { translate: at(steps), offset: 1 },
  ];
}

/**
 * A number that rolls up to its value like a mileage counter when it comes on screen.
 *
 * The server sends the final number, so it is right without JavaScript, for search engines
 * and with reduced motion. Only `translate` is animated and every digit keeps its width, so
 * nothing around it moves and the main thread stays free.
 */
export function CountUp({ value }: { value: number | string }) {
  const reduced = useReducedMotion();
  const box = React.useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = React.useState<"rest" | "ready" | "done">("rest");
  const text = typeof value === "number" ? value.toLocaleString("en-GB") : value;

  // Set to zero just before it scrolls into view, so nobody sees the final number first.
  React.useEffect(() => {
    if (reduced || phase !== "rest") return;
    const near = new IntersectionObserver(([e]) => e?.isIntersecting && setPhase("ready"), {
      rootMargin: "260px 0px",
    });
    near.observe(box.current!);
    return () => near.disconnect();
  }, [reduced, phase]);

  React.useLayoutEffect(() => {
    if (phase !== "ready") return;
    const el = box.current!;
    const rolls = [...el.querySelectorAll<HTMLElement>("[data-roll]")].map((strip) => {
      const roll = strip.animate(turnsOf(strip.childElementCount - 1, Number(strip.dataset.roll)), {
        duration: DURATION,
        easing: "cubic-bezier(0.22, 0.72, 0.16, 1)",
        fill: "both",
      });
      roll.pause();
      return roll;
    });
    const seen = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        seen.disconnect();
        rolls.forEach((r) => r.play());
      },
      { threshold: 0.7 },
    );
    seen.observe(el);
    if (rolls[0]) rolls[0].onfinish = () => setPhase("done");
    return () => {
      seen.disconnect();
      rolls.forEach((r) => r.cancel());
    };
  }, [phase]);

  const digits = text.replace(/\D/g, "");
  let index = 0;
  return (
    <span ref={box} className="inline-flex">
      <span className="sr-only">{text}</span>
      {[...text].map((char, i) => {
        if (!/\d/.test(char))
          return (
            <span key={i} aria-hidden>
              {char}
            </span>
          );
        // 36 counts 0 to 36 in the last digit and 0 to 3 in the first.
        const count = Number(digits.slice(0, ++index));
        const steps = count <= EVERY_STEP ? count : (TURNS[digits.length - index] ?? 1) * 10 + Number(char);
        return (
          <span key={i} aria-hidden className="relative inline-block [clip-path:inset(0_-0.2em)]">
            <span className={phase === "ready" ? "invisible" : undefined}>{char}</span>
            {phase === "ready" ? (
              <span
                data-roll={Number(digits) / 10 ** (digits.length - index)}
                className="absolute inset-x-0 top-0 flex flex-col will-change-[translate]"
              >
                {Array.from({ length: steps + 1 }, (_, n) => (
                  <span key={n}>{n % 10}</span>
                ))}
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
