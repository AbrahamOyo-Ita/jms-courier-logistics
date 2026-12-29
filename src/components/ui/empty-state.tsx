import * as React from "react";
import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

function EmptyState({
  icon,
  title,
  description,
  action,
  tone = "empty",
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  /** `error` uses role="alert" so screen readers announce it. */
  tone?: "empty" | "error";
  className?: string;
}) {
  return (
    <div
      data-slot="empty-state"
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card/60 px-6 py-12 text-center",
        tone === "error" && "border-danger/40",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-14 place-items-center rounded-full [&_svg]:size-6",
          tone === "error" ? "bg-danger/10 text-danger" : "bg-accent text-accent-foreground",
        )}
      >
        {icon ?? <Inbox />}
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description ? <div className="max-w-sm text-sm text-muted-foreground">{description}</div> : null}
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export { EmptyState };
