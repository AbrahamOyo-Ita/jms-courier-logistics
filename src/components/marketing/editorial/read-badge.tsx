import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The round arrow on an article's photo. When the card (`group`) is pointed at or reached
 * with the keyboard it opens into a gold "Read" pill. Decorative: the title is the link.
 */
export function ReadBadge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute right-4 bottom-4 flex h-12 items-center rounded-full bg-white p-1 text-navy-950 shadow-soft transition-colors duration-300 group-focus-within:bg-gold-400 group-hover:bg-gold-400",
        className,
      )}
    >
      <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-500 ease-out-soft group-focus-within:grid-cols-[1fr] group-hover:grid-cols-[1fr] motion-reduce:transition-none">
        <span className="overflow-hidden font-display text-[15px] font-bold whitespace-nowrap">
          <span className="block pr-1 pl-4">Read</span>
        </span>
      </span>
      <span className="grid size-10 place-items-center">
        <ArrowUpRight className="size-5 transition-transform duration-500 ease-out-soft group-focus-within:rotate-45 group-hover:rotate-45" />
      </span>
    </span>
  );
}
