import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge must know the custom theme tokens in globals.css. Otherwise it reads
 * `text-display` as a text colour and drops it when a colour such as `text-white`
 * follows, and reads `shadow-soft` / `rounded-4xl` / `ease-out-soft` the wrong way.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["hero", "display", "title", "statement", "headline", "column", "mega"] }],
      shadow: [{ shadow: ["soft", "lift"] }],
      ease: [{ ease: ["out-soft"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
