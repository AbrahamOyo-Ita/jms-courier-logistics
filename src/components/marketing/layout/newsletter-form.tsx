"use client";

import * as React from "react";
import { ArrowRight, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { newsletterSchema } from "@/lib/marketing/schemas";
import { subscribeToNewsletter } from "@/server/actions/marketing";
import { useWords } from "@/components/marketing/words";

type Status = { tone: "ok" | "error"; text: string } | null;

export function NewsletterForm({ className }: { className?: string }) {
  const t = useWords();
  const id = React.useId();
  const [pending, startTransition] = React.useTransition();
  const [status, setStatus] = React.useState<Status>(null);
  const [fieldError, setFieldError] = React.useState<string | null>(null);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const parsed = newsletterSchema.safeParse(data);
    if (!parsed.success) {
      setFieldError(parsed.error.issues.find((i) => i.path[0] === "email")?.message ?? "Enter a valid email address");
      setStatus(null);
      return;
    }
    setFieldError(null);
    startTransition(async () => {
      const res = await subscribeToNewsletter(parsed.data);
      if (res.status === "ok") {
        form.reset();
        setStatus({ tone: "ok", text: res.message });
      } else if (res.status === "invalid") {
        setFieldError(res.fieldErrors.email?.[0] ?? "Enter a valid email address");
      } else {
        setStatus({ tone: "error", text: res.message });
      }
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className={cn("flex flex-col gap-2", className)}
      aria-labelledby={`${id}-label`}
    >
      <label id={`${id}-label`} htmlFor={`${id}-email`} className="text-sm font-semibold text-white">
        {t("Shipping tips and JMS news, about once a month")}
      </label>
      <div className="flex h-14 items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1.5 pr-1.5 pl-5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/40">
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="you@example.com"
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={`${id}-msg`}
          className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-white/50"
        />
        {/* Honeypot: hidden from people and assistive tech. */}
        <input name="company" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" defaultValue="" />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-gold-500 px-5 text-sm font-semibold text-navy-950 transition-colors outline-none hover:bg-gold-400 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-70"
        >
          {pending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
          {t("Subscribe")}
          {pending ? null : <ArrowRight aria-hidden className="size-4" />}
        </button>
      </div>
      <p
        id={`${id}-msg`}
        aria-live="polite"
        className={cn("min-h-5 text-sm", fieldError || status?.tone === "error" ? "text-[#FCA5A5]" : "text-white/70")}
      >
        {fieldError ?? status?.text ?? t("No spam. Unsubscribe with one click.")}
      </p>
    </form>
  );
}
