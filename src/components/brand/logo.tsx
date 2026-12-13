import Image from "next/image";

import { cn } from "@/lib/utils";
import { brand } from "@/lib/config/brand";

/**
 * The supplied JMS logo files (A3: never redraw the logo).
 * Until the client supplies them, public/brand/*.svg are marked placeholders.
 */
export function Logo({
  tone = "colour",
  className,
  priority,
}: {
  tone?: "colour" | "white";
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={tone === "white" ? "/brand/jms-logo-white.svg" : "/brand/jms-logo.svg"}
      alt={brand.name}
      width={220}
      height={56}
      priority={priority}
      unoptimized
      className={cn("h-9 w-auto", className)}
    />
  );
}
