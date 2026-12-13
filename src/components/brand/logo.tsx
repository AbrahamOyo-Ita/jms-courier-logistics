import Image from "next/image";

import { cn } from "@/lib/utils";
import { brand } from "@/lib/config/brand";

/**
 * The JMS logo supplied by the client (public/images/logo), trimmed of its empty
 * margin by `pnpm brand:assets`. Never redrawn (A3).
 */
const FILES = {
  colour: { src: "/brand/jms-logo.png", width: 652, height: 325 },
  white: { src: "/brand/jms-logo-white.png", width: 652, height: 303 },
  black: { src: "/brand/jms-logo-black.png", width: 652, height: 327 },
} as const;

export function Logo({
  tone = "colour",
  className,
  priority,
}: {
  tone?: keyof typeof FILES;
  className?: string;
  priority?: boolean;
}) {
  const f = FILES[tone];
  return (
    <Image
      src={f.src}
      alt={brand.name}
      width={f.width}
      height={f.height}
      priority={priority}
      sizes="160px"
      className={cn("h-10 w-auto", className)}
    />
  );
}
