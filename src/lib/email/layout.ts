import { brand, isPlaceholder } from "@/lib/config/brand";

/**
 * The one JMS email design. Every message (tracking, trips, invitations, support, and the
 * Supabase Auth emails) is built from these blocks, so they all look the same and every
 * value is HTML-escaped. Tables and inline styles because Outlook and Gmail need them.
 * Colours are the A3 tokens; gold text appears on navy only.
 */
export type EmailBlock =
  | { type: "text"; text: string }
  | { type: "details"; rows: [label: string, value: string][] }
  | { type: "code"; label: string; value: string }
  | { type: "quote"; text: string }
  | { type: "progress"; steps: string[]; current: number }
  | { type: "notice"; tone: "info" | "warning"; text: string };

export type EmailContent = {
  /** Shown beside the subject in the inbox. */
  preview: string;
  eyebrow: string;
  title: string;
  blocks: EmailBlock[];
  cta?: { label: string; url: string };
  /** Why this person received it. */
  reason: string;
};

const C = {
  navy950: "#06122E",
  navy900: "#0A1A3F",
  blue700: "#1B3FA0",
  gold: "#FFC21A",
  page: "#F4F6FA",
  line: "#E8ECF3",
  body: "#4A5670",
  ink: "#111827",
  muted: "#5B6780",
};
const FONT = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const HEAD = "'Plus Jakarta Sans','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono',Menlo,Consolas,monospace";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const lines = (text: string) => escapeHtml(text.trim()).replace(/\r?\n/g, "<br>");

/** Only web links ever reach an href: no javascript:, data: or broken values. */
function safeUrl(url: string): string {
  if (url.startsWith("{{ .SiteURL }}/")) return url; // Supabase Auth template variable.
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("Unsafe email link");
  return parsed.toString();
}

function blockHtml(block: EmailBlock): string {
  const wrap = (inner: string) => `<tr><td style="padding:0 0 20px">${inner}</td></tr>`;
  switch (block.type) {
    case "text":
      return wrap(`<p style="margin:0;font:400 16px/26px ${FONT};color:${C.body}">${lines(block.text)}</p>`);
    case "details":
      return wrap(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};border-radius:16px">${block.rows
          .map(
            ([label, value], i) =>
              `<tr><td style="padding:14px 18px;font:400 14px/20px ${FONT};color:${C.muted};${i ? `border-top:1px solid ${C.line};` : ""}">${escapeHtml(label)}</td><td align="right" style="padding:14px 18px;font:600 14px/20px ${FONT};color:${C.ink};${value.length <= 24 ? "white-space:nowrap;" : "word-break:break-word;"}${i ? `border-top:1px solid ${C.line};` : ""}">${escapeHtml(value)}</td></tr>`,
          )
          .join("")}</table>`,
      );
    case "code":
      return wrap(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.navy900};border-radius:16px"><tr><td align="center" style="padding:22px 18px 6px;font:600 12px/16px ${FONT};letter-spacing:1.4px;text-transform:uppercase;color:#C2D0ED">${escapeHtml(block.label)}</td></tr><tr><td align="center" style="padding:0 18px 24px;font:700 36px/46px ${MONO};letter-spacing:8px;color:${C.gold}">${escapeHtml(block.value)}</td></tr></table>`,
      );
    case "quote":
      return wrap(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:4px 0 4px 18px;border-left:3px solid ${C.blue700};font:400 16px/26px ${FONT};color:${C.ink}">${lines(block.text)}</td></tr></table>`,
      );
    case "progress":
      return wrap(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${block.steps
          .map(
            (step, i) =>
              `<td width="${Math.floor(100 / block.steps.length)}%" valign="top" style="padding:0 ${i === block.steps.length - 1 ? 0 : 6}px 0 0"><div style="height:6px;border-radius:3px;background:${i <= block.current ? C.blue700 : C.line};font-size:0;line-height:0">&nbsp;</div><div style="padding-top:8px;font:${i === block.current ? 700 : 400} 12px/16px ${FONT};color:${i <= block.current ? C.ink : C.muted}">${escapeHtml(step)}</div></td>`,
          )
          .join("")}</tr></table>`,
      );
    case "notice": {
      const [bg, fg] = block.tone === "warning" ? ["#FFF4D1", "#6B4700"] : ["#EAF0FE", "#142F7A"];
      return wrap(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:14px 18px;border-radius:14px;background:${bg};font:400 14px/22px ${FONT};color:${fg}">${lines(block.text)}</td></tr></table>`,
      );
    }
  }
}

function blockText(block: EmailBlock): string {
  switch (block.type) {
    case "text":
    case "notice":
      return block.text.trim();
    case "details":
      return block.rows.map(([label, value]) => `${label}: ${value}`).join("\n");
    case "code":
      return `${block.label}: ${block.value}`;
    case "quote":
      return block.text
        .trim()
        .split(/\r?\n/)
        .map((l) => `> ${l}`)
        .join("\n");
    case "progress":
      return `Status: ${block.steps[block.current] ?? ""}`;
  }
}

/** Renders the HTML and plain-text versions. `site` is the absolute site address, without a trailing slash. */
export function renderEmail(
  content: EmailContent,
  site: string,
  reach: { phone: string; email: string } = brand.contact,
): { html: string; text: string } {
  const url = content.cta ? safeUrl(content.cta.url) : null;
  const address = `${brand.headOffice.street}, ${brand.headOffice.city}, ${brand.headOffice.region}, ${brand.headOffice.country}`;
  const contact = [reach.phone, reach.email].filter((v) => !isPlaceholder(v));
  const href = url ? escapeHtml(url) : "";
  const button = url
    ? `<tr><td style="padding:4px 0 24px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${C.blue700}" style="border-radius:999px"><a href="${href}" style="display:inline-block;padding:15px 30px;font:600 16px/20px ${FONT};color:#FFFFFF;text-decoration:none;border-radius:999px">${escapeHtml(content.cta!.label)}</a></td></tr></table></td></tr><tr><td style="padding:0 0 8px;font:400 13px/20px ${FONT};color:${C.muted}">Button not working? Copy this link into your browser:<br><a href="${href}" style="color:${C.blue700};word-break:break-all">${href}</a></td></tr>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.title)}</title>
<style>@media (max-width:480px){.pad{padding-left:22px!important;padding-right:22px!important}.title{font-size:25px!important;line-height:32px!important}}</style>
</head>
<body style="margin:0;padding:0;background:${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(content.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td class="pad" bgcolor="${C.navy950}" style="padding:30px 40px 28px;background:${C.navy950};border-radius:28px 28px 0 0"><img src="${escapeHtml(site)}/brand/jms-logo-white.png" width="112" height="52" alt="${escapeHtml(brand.name)}" style="display:block;border:0;font:700 18px/24px ${HEAD};color:#FFFFFF"><p style="margin:26px 0 10px;font:600 12px/16px ${FONT};letter-spacing:1.6px;text-transform:uppercase;color:${C.gold}">${escapeHtml(content.eyebrow)}</p><h1 class="title" style="margin:0;font:700 29px/37px ${HEAD};letter-spacing:-0.5px;color:#FFFFFF">${escapeHtml(content.title)}</h1></td></tr>
<tr><td class="pad" bgcolor="#FFFFFF" style="padding:32px 40px 22px;background:#FFFFFF;border-radius:0 0 28px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${content.blocks.map(blockHtml).join("")}${button}</table></td></tr>
<tr><td class="pad" style="padding:26px 40px;font:400 12px/20px ${FONT};color:${C.muted}"><strong style="color:${C.ink}">${escapeHtml(brand.name)}</strong><br>${escapeHtml(brand.tagline)}<br>${escapeHtml(address)}${contact.length ? `<br>${contact.map(escapeHtml).join(" · ")}` : ""}<br><br>${escapeHtml(content.reason)}</td></tr>
</table>
</td></tr></table>
</body>
</html>
`;
  const text = [
    content.title,
    ...content.blocks.map(blockText),
    ...(url ? [`${content.cta!.label}: ${url}`] : []),
    `--\n${brand.name}\n${address}${contact.length ? `\n${contact.join(" · ")}` : ""}`,
    content.reason,
  ].join("\n\n");
  return { html, text };
}
