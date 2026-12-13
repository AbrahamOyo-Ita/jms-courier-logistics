"use client";

import * as React from "react";

/**
 * Sets data-playing="true" only while the wrapper is on screen, so CSS animations
 * inside can pause off screen (`group-data-[playing=false]:[animation-play-state:paused]`).
 * Saves main-thread paint work on long pages.
 */
export function PlayWhenVisible({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setPlaying(Boolean(e?.isIntersecting)), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} data-playing={playing} className={className}>
      {children}
    </div>
  );
}
