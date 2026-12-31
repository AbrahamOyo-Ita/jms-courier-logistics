import Image from "next/image";

import { photoPreview } from "@/lib/marketing/photo-preview";
import { cn } from "@/lib/utils";

/** A photograph in the site's rounded frame. It settles as it scrolls into view. */
export function FramePhoto({
  src,
  alt,
  sizes,
  className,
  imageClassName,
}: {
  src: string;
  alt: string;
  sizes: string;
  /** Give it a size: an aspect ratio, or a height. */
  className?: string;
  imageClassName?: string;
}) {
  return (
    <div className={cn("frame-photo relative overflow-hidden rounded-[28px] bg-navy-900", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        quality={72}
        {...photoPreview(src)}
        className={cn("object-cover", imageClassName)}
      />
    </div>
  );
}
