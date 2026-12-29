"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { updateNotificationTemplate } from "@/server/actions/notification-templates";

export function NotificationTemplateEditor({
  status,
  initialTitle,
  initialBody,
}: {
  status: string;
  initialTitle: string;
  initialBody: string;
}) {
  const [title, setTitle] = React.useState(initialTitle);
  const [body, setBody] = React.useState(initialBody);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const result = await updateNotificationTemplate({ status, title, body });
    setBusy(false);
    setMessage(result.ok ? "Template saved." : result.message);
  }
  return (
    <form onSubmit={(event) => void save(event)} className="space-y-3 rounded-[22px] border bg-card p-5">
      <p className="font-mono text-xs font-semibold tracking-wide text-blue-700 dark:text-highlight uppercase">
        {status.replaceAll("_", " ")}
      </p>
      <label className="block text-sm font-medium">
        Title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          className="mt-1 block min-h-11 w-full rounded-xl border bg-background px-3 focus-visible:ring-2 focus-visible:ring-blue-500"
        />
      </label>
      <label className="block text-sm font-medium">
        Message
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={500}
          required
          className="mt-1 block min-h-24 w-full rounded-xl border bg-background p-3 focus-visible:ring-2 focus-visible:ring-blue-500"
        />
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={busy} loading={busy}>
          Save template
        </Button>
        {message ? (
          <span role="status" className="text-sm">
            {message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
