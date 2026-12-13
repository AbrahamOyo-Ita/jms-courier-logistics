import { describe, expect, it } from "vitest";

import { EMAIL_TEMPLATES } from "./registry";

const SUSPICIOUS_PHRASES = [
  /click here/i,
  /act now/i,
  /free money/i,
  /guaranteed/i,
  /\bwinner\b/i,
  /risk[- ]free/i,
  /cash bonus/i,
  /\bbuy now\b/i,
];

describe("JMS email deliverability preflight", () => {
  it("keeps subjects and previews useful, concise, and free of common spam triggers", () => {
    for (const template of EMAIL_TEMPLATES) {
      const subject = template.subjectLine(template.sampleProps);
      const copy = `${subject}\n${template.previewText}`;
      expect(subject.length, `${template.id} subject length`).toBeLessThanOrEqual(78);
      expect(template.previewText.length, `${template.id} preview length`).toBeLessThanOrEqual(130);
      expect(copy, `${template.id} repeated exclamation`).not.toMatch(/!{2,}/);
      expect(copy, `${template.id} all-caps subject`).not.toBe(subject.toUpperCase());
      for (const phrase of SUSPICIOUS_PHRASES) expect(copy, `${template.id} spam phrase ${phrase}`).not.toMatch(phrase);

      const text = template.plainText(template.sampleProps);
      if (template.marketing) {
        expect(text, `${template.id} marketing plain-text unsubscribe`).toContain("Unsubscribe:");
        expect(text).toContain(template.sampleProps.unsubscribeUrl);
      } else {
        expect(text, `${template.id} transactional plain text must not include an unsubscribe CTA`).not.toContain(
          "Unsubscribe:",
        );
        expect(text).not.toContain(template.sampleProps.unsubscribeUrl);
      }
    }
  });

  it("requires a valid unsubscribe URL for marketing templates", () => {
    for (const template of EMAIL_TEMPLATES.filter((item) => item.marketing)) {
      const { unsubscribeUrl: _url, ...withoutUnsubscribe } = template.sampleProps;
      expect(() => template.schema.parse(withoutUnsubscribe), template.id).toThrow();
    }
  });

  it("includes an unsubscribe link only in marketing HTML", async () => {
    for (const template of EMAIL_TEMPLATES) {
      const html = await template.renderHtml(template.sampleProps, { siteOrigin: "https://www.jmslogistics.com" });
      const document = new DOMParser().parseFromString(html, "text/html");
      const unsubscribe = document.querySelector('a[href*="/email/unsubscribe/"]');
      expect(Boolean(unsubscribe), template.id).toBe(Boolean(template.marketing));
    }
  }, 120_000);
});
