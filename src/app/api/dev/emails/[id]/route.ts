import { renderEmailPreview } from "@/emails/preview";
import { getEmailTemplate } from "@/emails/registry";
import type { EmailTheme } from "@/emails/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEV_EMAILS !== "true") {
    return new Response("Not found", { status: 404 });
  }

  const { id } = await context.params;
  if (!getEmailTemplate(id)) return new Response("Email template not found", { status: 404 });

  const requestUrl = new URL(request.url);
  const theme: EmailTheme = requestUrl.searchParams.get("theme") === "dark" ? "dark" : "light";
  const { html } = await renderEmailPreview(id, theme, requestUrl.origin);

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
