import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Heading block + body for an auth screen. The layout supplies the photo panel and
 * frame; this keeps every screen's title, copy and spacing consistent.
 */
export function AuthCard({
  eyebrow,
  title,
  description,
  icon,
  children,
  footer,
  wide,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-6", wide ? "max-w-[680px]" : "max-w-[440px]", className)}>
      <header className="flex flex-col gap-3">
        {icon ? (
          <span className="grid size-13 place-items-center rounded-2xl bg-blue-700 text-white shadow-soft [&_svg]:size-6">
            {icon}
          </span>
        ) : null}
        {eyebrow ? (
          <span className="w-fit rounded-full border border-slate-400/50 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-slate-600 uppercase">
            {eyebrow}
          </span>
        ) : null}
        <h1 className="font-display text-[1.875rem] leading-[1.1] font-bold tracking-[-0.02em] text-navy-950 sm:text-4xl">
          {title}
        </h1>
        {description ? <p className="text-[15px] leading-relaxed text-slate-600">{description}</p> : null}
      </header>
      {children}
      {footer ? <footer className="border-t border-slate-100 pt-5 text-sm text-slate-600">{footer}</footer> : null}
    </div>
  );
}
