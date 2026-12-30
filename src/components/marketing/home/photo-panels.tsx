import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

export type PhotoPanel = {
  href: string;
  title: string;
  body: React.ReactNode;
  image: string;
  /** Which part of the photo stays in view while the panel is narrow. */
  focus?: string;
  cta: string;
};

/**
 * Photographs side by side, 12 to 16px from the edges of the page. The one under the
 * pointer, or holding keyboard focus, opens up. Stacked on phones and tablets.
 */
export function PhotoPanels({ panels, size = "mega" }: { panels: PhotoPanel[]; size?: "mega" | "headline" }) {
  return (
    <ul
      style={{ ["--panels" as string]: panels.length }}
      className="photo-panels flex flex-col gap-3 px-3 md:px-4 lg:h-[min(86svh,820px)] lg:min-h-[580px] lg:flex-row"
    >
      {panels.map((p) => (
        <li
          key={p.href}
          className="group relative isolate h-[max(320px,46svh)] overflow-hidden rounded-[28px] bg-navy-950 text-white lg:h-auto"
        >
          {/* A window onto a photo of fixed width: opening the panel reveals, never stretches. */}
          <div className="absolute inset-y-0 left-1/2 -z-20 w-full -translate-x-1/2 lg:w-[64vw]">
            <Image
              src={p.image}
              alt=""
              fill
              sizes="(min-width: 1024px) 64vw, 100vw"
              className="object-cover transition-transform duration-1000 ease-out-soft group-focus-within:scale-105 group-hover:scale-105 motion-reduce:transform-none"
              style={{ objectPosition: p.focus }}
            />
          </div>
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(6,18,46,0.94)_0%,rgba(6,18,46,0.62)_34%,rgba(6,18,46,0)_72%)]"
          />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-6 md:p-9 lg:w-[min(560px,64vw)]">
            <h3
              className={cn(
                "font-display font-extrabold",
                size === "mega"
                  ? "text-[clamp(4.5rem,9.5vw,10rem)] leading-[0.84] tracking-[-0.055em]"
                  : "max-w-[11ch] text-display lg:max-w-[min(11ch,calc((100vw-60px)/(var(--panels)+0.9)-76px))] xl:text-headline",
              )}
            >
              <Link
                href={p.href}
                className="outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-4 focus-visible:after:ring-gold-400 focus-visible:after:ring-inset"
              >
                {p.title}
              </Link>
            </h3>
            <div className="max-w-[38ch] text-base leading-relaxed text-white/90 md:text-lg lg:max-w-[min(38ch,calc((100vw-60px)/(var(--panels)+0.9)-76px))]">
              {p.body}
            </div>
            <span aria-hidden className="mt-1 inline-flex items-center gap-2 text-[15px] font-semibold text-gold-400">
              {p.cta}
              <ArrowUpRight className="size-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
