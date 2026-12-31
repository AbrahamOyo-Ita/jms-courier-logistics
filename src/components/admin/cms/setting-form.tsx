"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import type { SettingKey, SearchSettings, SiteContact } from "@/lib/cms/settings";
import { cn } from "@/lib/utils";
import { saveSiteSetting } from "@/server/actions/admin-page-text";

const field =
  "mt-1.5 h-12 w-full rounded-xl border bg-background px-3.5 text-base outline-none focus-visible:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/30";

function useSave(key: SettingKey) {
  const router = useRouter();
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = React.useTransition();
  const save = (value: unknown) =>
    start(async () => {
      const r = await saveSiteSetting(key, value);
      setMessage({ ok: r.ok, text: r.message });
      if (r.ok) router.refresh();
    });
  return { message, pending, save };
}

function Submit({
  canSave,
  pending,
  message,
}: { canSave: boolean } & Pick<ReturnType<typeof useSave>, "pending" | "message">) {
  return (
    <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
      <button
        disabled={!canSave || pending}
        className="h-12 rounded-full bg-blue-700 px-7 text-sm font-bold text-white disabled:opacity-50"
      >
        {pending ? "Publishing…" : "Publish"}
      </button>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn(
            "text-sm",
            message.ok ? "text-green-800 dark:text-green-400" : "text-red-700 dark:text-red-400",
          )}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

const SOCIAL: { key: keyof SiteContact["socials"]; label: string; example: string }[] = [
  { key: "instagram", label: "Instagram", example: "https://instagram.com/…" },
  { key: "facebook", label: "Facebook", example: "https://facebook.com/…" },
  { key: "x", label: "X (Twitter)", example: "https://x.com/…" },
  { key: "linkedin", label: "LinkedIn", example: "https://linkedin.com/company/…" },
];

export function ContactForm({ value, canSave }: { value: SiteContact; canSave: boolean }) {
  const { save, ...state } = useSave("contact");
  return (
    <form
      className="grid gap-x-5 gap-y-5 rounded-[24px] border bg-card p-6 sm:grid-cols-2 sm:p-7"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const text = (name: string) => String(f.get(name) ?? "").trim();
        save({
          phone: text("phone"),
          whatsapp: text("whatsapp"),
          email: text("email"),
          hours: text("hours"),
          socials: Object.fromEntries(SOCIAL.map((s) => [s.key, text(s.key)])),
        });
      }}
    >
      <label className="text-sm font-semibold">
        Phone
        <input name="phone" type="tel" required defaultValue={value.phone} className={field} />
        <Help>With the country code. Every phone number and call button on the site changes with it.</Help>
      </label>
      <label className="text-sm font-semibold">
        WhatsApp
        <input name="whatsapp" type="tel" defaultValue={value.whatsapp} placeholder="+234 …" className={field} />
        <Help>Leave empty to hide the WhatsApp buttons.</Help>
      </label>
      <label className="text-sm font-semibold">
        Email
        <input name="email" type="email" required defaultValue={value.email} className={field} />
        <Help>Shown on the site, and where job applications go.</Help>
      </label>
      <label className="text-sm font-semibold">
        Phone and chat hours
        <input
          name="hours"
          maxLength={120}
          defaultValue={value.hours}
          placeholder="Monday to Saturday, 8am to 6pm"
          className={field}
        />
        <Help>Each office has its own opening hours, under Offices and hubs.</Help>
      </label>
      <h3 className="mt-3 font-display text-lg font-bold sm:col-span-2">Social pages</h3>
      {SOCIAL.map((s) => (
        <label key={s.key} className="text-sm font-semibold">
          {s.label}
          <input
            name={s.key}
            type="url"
            defaultValue={value.socials[s.key] ?? ""}
            placeholder={s.example}
            className={field}
          />
        </label>
      ))}
      <p className="text-sm text-muted-foreground sm:col-span-2">A network with no link does not show in the footer.</p>
      <Submit canSave={canSave} {...state} />
    </form>
  );
}

export function SearchForm({ value, canSave }: { value: SearchSettings; canSave: boolean }) {
  const { save, ...state } = useSave("search");
  return (
    <form
      className="grid gap-5 rounded-[24px] border bg-card p-6 sm:grid-cols-2 sm:p-7"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save({ google: String(f.get("google") ?? ""), bing: String(f.get("bing") ?? "") });
      }}
    >
      <label className="text-sm font-semibold">
        Google code
        <input name="google" defaultValue={value.google} spellCheck={false} className={field} />
        <Help>Paste the whole tag from Search Console, or only the code inside it.</Help>
      </label>
      <label className="text-sm font-semibold">
        Bing code
        <input name="bing" defaultValue={value.bing} spellCheck={false} className={field} />
        <Help>Optional. From Bing Webmaster Tools.</Help>
      </label>
      <Submit canSave={canSave} {...state} />
    </form>
  );
}

function Help({ children }: { children: React.ReactNode }) {
  return <span className="mt-1.5 block text-xs font-normal text-muted-foreground">{children}</span>;
}
