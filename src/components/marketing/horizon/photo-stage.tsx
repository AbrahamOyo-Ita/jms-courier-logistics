"use client";

import * as React from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

export type StagePhoto = { id: string; src: string };

/**
 * A stack of photographs that change by rising over the horizon (marketing.css). The
 * resting photo is a plain <Image>, so the first one paints without JavaScript (LCP).
 *
 * The parent owns which slide is current (see home/hero/slideshow-state.ts) and which are
 * mounted; `onSettled` fires when a change has finished. With reduced motion the global
 * rule in globals.css shortens the change to nothing.
 */
export function PhotoStage({
  photos,
  mounted,
  current,
  previous,
  sizes,
  priority = false,
  onReady,
  onSettled,
  className,
}: {
  photos: StagePhoto[];
  mounted: number[];
  current: number;
  previous: number | null;
  sizes: string;
  /** The first photo is the page's LCP image. */
  priority?: boolean;
  onReady: (index: number, ready: boolean) => void;
  onSettled: () => void;
  className?: string;
}) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      {mounted.map((i) => {
        const rising = i === current && previous !== null;
        const shown = i === current || i === previous;
        return (
          <div
            key={photos[i]!.id}
            className={cn(
              "absolute inset-0",
              rising && "photo-rise",
              i === previous && "photo-leave",
              !shown && "invisible",
            )}
            onAnimationEnd={(e) => {
              if (rising && e.target === e.currentTarget) onSettled();
            }}
          >
            {/* The slow push-in starts only once the photo has landed. */}
            <div className={cn("absolute inset-0", shown && !rising && "photo-drift")}>
              <Layer
                src={photos[i]!.src}
                sizes={sizes}
                priority={priority && i === 0}
                onReady={(ready) => onReady(i, ready)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** One photo. Reports when its picture is decoded, and again when it unmounts. */
function Layer({
  src,
  sizes,
  priority,
  onReady,
}: {
  src: string;
  sizes: string;
  priority: boolean;
  onReady: (ready: boolean) => void;
}) {
  const ref = React.useRef<HTMLImageElement>(null);
  const report = React.useRef(onReady);
  React.useLayoutEffect(() => {
    report.current = onReady;
  });
  const ready = React.useCallback(() => {
    const img = ref.current;
    if (!img?.naturalWidth) return;
    // Decoding first keeps the change from stuttering on its opening frame.
    img
      .decode()
      .catch(() => {})
      .then(() => {
        if (ref.current === img) report.current(true);
      });
  }, []);
  React.useEffect(() => {
    if (ref.current?.complete) ready();
    return () => report.current(false);
  }, [ready]);
  return (
    <Image
      ref={ref}
      src={src}
      alt=""
      fill
      sizes={sizes}
      quality={72}
      priority={priority}
      loading={priority ? undefined : "lazy"}
      onLoad={ready}
      className="object-cover"
    />
  );
}
