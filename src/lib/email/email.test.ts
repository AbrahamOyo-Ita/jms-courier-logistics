import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { renderEmail } from "./layout";
import {
  AUTH_EMAILS,
  deliveryCodeEmail,
  noticeEmail,
  supportReplyEmail,
  teamInviteEmail,
  trackingEmail,
} from "./templates";

const SITE = "https://www.jmslogistics.com";
const DIR = join(__dirname, "..", "..", "..", "supabase", "templates");

/** Supabase Auth expects these exact links (docs/deployment.md §1.4). */
const LINKS: Record<string, string | null> = {
  confirmation: "type=signup",
  invite: "type=invite&next=/reset-password?invite=1",
  magic_link: "type=magiclink",
  recovery: "type=recovery",
  email_change: "type=email_change",
  reauthentication: null,
};

// Go's template engine prints the text around its variables as is; keep the plain "&".
const authHtml = (name: string) =>
  renderEmail(AUTH_EMAILS[name]!, "{{ .SiteURL }}").html.replace(/\{\{ \.TokenHash \}\}&amp;/g, "{{ .TokenHash }}&").replace(/&amp;next=/g, "&next=");

describe("email layout", () => {
  it("escapes everything people type", () => {
    const nasty = `<img src=x onerror="alert(1)">`;
    const { html } = renderEmail(supportReplyEmail({ subject: nasty, reply: nasty, reference: "TKT-1" }), SITE);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });

  it("refuses links that are not web links", () => {
    const message = noticeEmail({ title: "T", body: "B", href: "/app", url: "javascript:alert(1)" });
    expect(() => renderEmail(message, SITE)).toThrow(/Unsafe/);
  });

  it("carries the logo, the address and a plain-text version", () => {
    const { html, text } = renderEmail(
      trackingEmail({
        status: "in_transit",
        title: "In transit",
        body: "Your parcel is moving.",
        trackingId: "JMS-NG-GH-000125",
        route: "Lagos → Accra",
        url: `${SITE}/track/JMS-NG-GH-000125`,
      }),
      SITE,
    );
    expect(html).toContain(`${SITE}/brand/jms-logo-white.png`);
    expect(html).toContain("5 Akim Road");
    expect(html).not.toContain("[PLACEHOLDER");
    expect(text).toContain("Tracking ID: JMS-NG-GH-000125");
    expect(text).toContain(`Track this parcel: ${SITE}/track/JMS-NG-GH-000125`);
    expect(text).not.toMatch(/<[a-z]/i);
  });
});

describe("email content", () => {
  it("keeps the delivery code out of the subject and preview", () => {
    const m = deliveryCodeEmail({ trackingId: "JMS-NG-NG-000431", code: "482913", url: SITE });
    expect(m.subject + m.preview).not.toContain("482913");
    expect(renderEmail(m, SITE).html).toContain("482913");
  });

  it("shows no journey bar for exceptions such as a hold", () => {
    const m = (status: "on_hold" | "booked") =>
      trackingEmail({ status, title: "T", body: "B", trackingId: "JMS-NG-NG-000431", url: SITE }).blocks.some((b) => b.type === "progress");
    expect(m("on_hold")).toBe(false);
    expect(m("booked")).toBe(true);
  });

  it("names the area a notice is about and flags urgent ones", () => {
    const base = { title: "T", body: "B", url: SITE };
    expect(noticeEmail({ ...base, href: "/biz/claims/1" }).eyebrow).toBe("Your claim");
    expect(noticeEmail({ ...base, href: "/app/trips/1", urgent: true }).eyebrow).toBe("Important");
  });

  it("tells an invited person who invited them", () => {
    const m = teamInviteEmail({ organization: "Acme & Sons", team: "business", email: "a@b.co", url: SITE });
    expect(renderEmail(m, SITE).html).toContain("Acme &amp; Sons invited you");
  });
});

describe("Supabase Auth templates", () => {
  it.each(Object.keys(AUTH_EMAILS))("%s matches supabase/templates", (name) => {
    const html = authHtml(name);
    const query = LINKS[name];
    if (query) expect(html).toContain(`href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&${query}"`);
    else expect(html).toContain("{{ .Token }}");
    const file = join(DIR, `${name}.html`);
    // `pnpm emails:build` writes the files; the normal run checks they are up to date.
    if (process.env.UPDATE_EMAILS) {
      mkdirSync(DIR, { recursive: true });
      writeFileSync(file, html);
    }
    expect(readFileSync(file, "utf8")).toBe(html);
  });
});
