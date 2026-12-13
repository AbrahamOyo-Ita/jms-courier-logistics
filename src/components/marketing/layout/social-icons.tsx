import { cn } from "@/lib/utils";
import type { SocialLink } from "@/lib/marketing/site-map";

/** Simple monochrome glyphs (Lucide ships no brand icons). Rendered only for configured profiles. */
const PATHS: Record<SocialLink["network"], string> = {
  facebook: "M14 8h3V4h-3c-2.8 0-4.5 1.9-4.5 4.6V11H7v4h2.5v9h4v-9h3l.5-4h-3.5V8.8c0-.5.3-.8.5-.8Z",
  x: "M4 4h4.4l4.1 5.6L17.6 4H20l-6.4 7.2L20.5 20h-4.4l-4.4-6-5.4 6H4l6.7-7.5L4 4Z",
  linkedin:
    "M5 3.5A2 2 0 1 1 5 7.5a2 2 0 0 1 0-4ZM3.3 9h3.4v11H3.3V9Zm5.5 0h3.3v1.5c.5-.9 1.7-1.8 3.4-1.8 3.5 0 4.2 2.3 4.2 5.3v6h-3.4v-5.3c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V20H8.8V9Z",
  instagram:
    "M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3H8Zm4 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Zm0 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM17 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z",
};

export function SocialIcons({
  links,
  className,
  itemClassName,
}: {
  links: SocialLink[];
  className?: string;
  itemClassName?: string;
}) {
  if (links.length === 0) return null;
  return (
    <ul className={cn("flex items-center gap-1", className)}>
      {links.map((l) => (
        <li key={l.network}>
          <a
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`JMS on ${l.label}`}
            className={cn(
              "grid size-9 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
              itemClassName,
            )}
          >
            <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-current">
              <path d={PATHS[l.network]} fillRule="evenodd" />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
