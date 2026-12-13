import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  EMPTY_STATE_BY_VARIANT,
  type EmptyStateAction,
  type EmptyStateSize,
  type EmptyStateVariant,
} from "./catalog";
import { EmptyStateIllustration } from "./illustrations";

type EmptyStateProps = {
  variant: EmptyStateVariant;
  size?: EmptyStateSize;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Override the default CTA with a custom button, form control or link. */
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  onSecondaryAction?: () => void;
  className?: string;
  compact?: boolean;
};

function DefaultAction({
  action,
  secondary = false,
  onClick,
}: {
  action: EmptyStateAction;
  secondary?: boolean;
  onClick?: () => void;
}) {
  const button = (
    <Button
      type="button"
      variant={secondary ? "outline" : "primary"}
      size="sm"
      disabled={!action.href && !onClick}
      onClick={onClick}
    >
      {action.label}
    </Button>
  );

  if (!action.href) return button;
  return (
    <Button asChild type="button" variant={secondary ? "outline" : "primary"} size="sm">
      <Link href={action.href}>{action.label}</Link>
    </Button>
  );
}

/**
 * Brand empty, error and loading-state API. Each variant pairs concise, helpful copy
 * with an original inline illustration and an optional real action.
 */
export function EmptyState({
  variant,
  size = 240,
  title,
  description,
  action,
  secondaryAction,
  actionLabel,
  actionHref,
  onAction,
  onSecondaryAction,
  className,
  compact = false,
}: EmptyStateProps) {
  const definition = EMPTY_STATE_BY_VARIANT[variant];
  const headingId = React.useId();
  const primary = actionLabel ? { label: actionLabel, href: actionHref } : definition.action;
  const isError = ["404", "500", "forbidden", "session-expired", "payment-failed"].includes(variant);

  return (
    <section
      data-slot="empty-state"
      data-variant={variant}
      aria-labelledby={headingId}
      role={isError ? "alert" : undefined}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-5 py-8 text-center sm:px-8 sm:py-10",
        variant === "page-loader" && "border-transparent bg-transparent py-5",
        variant === "inline-loader" && "gap-1 border-transparent bg-transparent px-2 py-3",
        compact && "gap-2 px-4 py-5",
        className,
      )}
    >
      <EmptyStateIllustration variant={variant} size={size} />
      <div className="flex max-w-2xl flex-col items-center gap-2">
        <h2 id={headingId} className="text-balance font-display text-lg font-bold text-foreground sm:text-xl">
          {title ?? definition.title}
        </h2>
        {(description ?? definition.description) ? (
          <p className="max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            {description ?? definition.description}
          </p>
        ) : null}
      </div>
      {!compact ? (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {action ?? (primary ? <DefaultAction action={primary} onClick={onAction} /> : null)}
          {secondaryAction ??
            (definition.secondaryAction ? (
              <DefaultAction action={definition.secondaryAction} secondary onClick={onSecondaryAction} />
            ) : null)}
        </div>
      ) : null}
    </section>
  );
}

export type { EmptyStateProps };
