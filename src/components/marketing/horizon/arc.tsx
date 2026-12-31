import * as React from "react";

import { cn } from "@/lib/utils";

/** The horizon as a parabola, 0 to 10 high, on a stretched 100 by 10 drawing. */
export const HORIZON_PATH = "M0 10Q50 -10 100 10";

/** Distance from the top of that drawing to the curve, in % of its height. `x` is 0 to 100. */
export const horizonAt = (x: number) => 100 * (1 - 4 * (x / 100) * (1 - x / 100));

/** Its height on screen when it spans the page. */
export const HORIZON_HEIGHT = "h-[clamp(40px,8vw,128px)]";

/** Ground that covers the lower edge of a photograph. Put it inside the photo's positioned box. */
export function HorizonGround({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      className={cn("absolute inset-x-0 -bottom-px z-10 w-full fill-navy-950", HORIZON_HEIGHT, className)}
    >
      <path d={`${HORIZON_PATH}z`} />
    </svg>
  );
}
