import "server-only";

/**
 * WhatsApp Business Cloud API adapter (Phase 12). Off until JMS supplies an account
 * (docs/placeholders.md row 56): WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN and an
 * approved template, WHATSAPP_TRIP_TEMPLATE, with two body parameters (title, message).
 * Business-initiated messages must use an approved template and need the passenger's
 * opt-in, which checkout records in profiles.whatsapp_opt_in_at.
 */
export function whatsappConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_TRIP_TEMPLATE);
}

export function whatsappPayload(toE164: string, template: string, language: string, title: string, body: string) {
  return {
    messaging_product: "whatsapp",
    to: toE164.replace(/^\+/, ""),
    type: "template",
    template: {
      name: template,
      language: { code: language },
      components: [
        {
          type: "body",
          parameters: [
            { type: "text", text: title.slice(0, 60) },
            { type: "text", text: body.replace(/\s+/g, " ").slice(0, 900) },
          ],
        },
      ],
    },
  };
}

export async function sendWhatsApp(toE164: string, title: string, body: string): Promise<boolean> {
  const env = process.env;
  if (!whatsappConfigured(env)) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify(
        whatsappPayload(toE164, env.WHATSAPP_TRIP_TEMPLATE!, env.WHATSAPP_TEMPLATE_LANGUAGE || "en", title, body),
      ),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
