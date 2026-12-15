import { cn } from "@/lib/utils";

const STYLE: Record<string, string> = {
  get: "bg-[#e3f6ea] text-[#0f6b32]",
  post: "bg-accent text-blue-800",
  put: "bg-gold-100 text-[#6b3f00]",
  patch: "bg-gold-100 text-[#6b3f00]",
  delete: "bg-[#fde8e8] text-[#9b1c1c]",
};

/** HTTP method label for the API docs. Colours meet AA on their tint. */
export function MethodBadge({ method, className }: { method: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-14 justify-center rounded-md px-2 py-0.5 font-mono text-xs font-bold uppercase",
        STYLE[method] ?? "bg-slate-100 text-slate-900",
        className,
      )}
    >
      {method}
    </span>
  );
}
