import { describe, expect, it } from "vitest";

import { EMAIL_TEMPLATES } from "./registry";

function rgb(value: string): [number, number, number] | null {
  const hex = value.match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  if (hex) {
    const expanded =
      hex.length === 3
        ? hex
            .split("")
            .map((part) => part + part)
            .join("")
        : hex;
    return [0, 2, 4].map((offset) => Number.parseInt(expanded.slice(offset, offset + 2), 16)) as [
      number,
      number,
      number,
    ];
  }
  const channels = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return channels ? [Number(channels[1]), Number(channels[2]), Number(channels[3])] : null;
}

function luminance(color: [number, number, number]) {
  const linear = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrast(foreground: [number, number, number], background: [number, number, number]) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function closestBackground(element: HTMLElement): [number, number, number] | null {
  let current: HTMLElement | null = element;
  while (current) {
    const background = rgb(current.style.backgroundColor);
    if (background) return background;
    current = current.parentElement;
  }
  return null;
}

describe("JMS React Email quality gates", () => {
  it("registers exactly 86 distinct templates with validated sample data", () => {
    expect(EMAIL_TEMPLATES).toHaveLength(86);
    expect(new Set(EMAIL_TEMPLATES.map((template) => template.id)).size).toBe(86);
    for (const template of EMAIL_TEMPLATES) {
      expect(() => template.schema.parse(template.sampleProps), template.id).not.toThrow();
      expect(template.subjectLine(template.sampleProps).trim(), template.id).not.toBe("");
      expect(template.previewText.trim(), template.id).not.toBe("");
      expect(template.plainText(template.sampleProps).trim(), template.id).not.toBe("");
    }
  });

  it.each(["light", "dark"] as const)(
    "renders every template accessibly in %s mode",
    async (theme) => {
      for (const template of EMAIL_TEMPLATES) {
        const html = await template.renderHtml(
          { ...template.sampleProps, previewTheme: theme, siteOrigin: "https://www.jmslogistics.com" },
          { previewTheme: theme, siteOrigin: "https://www.jmslogistics.com" },
        );
        const document = new DOMParser().parseFromString(html, "text/html");
        expect(document.documentElement.lang, template.id).toBe("en");

        const shell = document.querySelector<HTMLElement>(".email-shell");
        expect(shell, `${template.id} should have a shared email shell`).not.toBeNull();
        expect(shell?.getAttribute("style")?.replace(/\s/g, ""), template.id).toContain("max-width:600px");

        for (const image of Array.from(document.querySelectorAll("img"))) {
          expect(image.getAttribute("alt")?.trim(), `${template.id} image alt`).toBeTruthy();
        }
        for (const paragraph of Array.from(document.querySelectorAll<HTMLElement>(".email-copy"))) {
          const size = Number.parseFloat(paragraph.style.fontSize);
          expect(size, `${template.id} primary body text should be at least 16px`).toBeGreaterThanOrEqual(16);
          const foreground = rgb(paragraph.style.color);
          const background = closestBackground(paragraph);
          if (foreground && background) {
            expect(
              contrast(foreground, background),
              `${template.id} primary body text contrast`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        }

        if (template.actionLabel && template.sampleProps.actionUrl) {
          expect(
            document.querySelector('table[role="presentation"] td[align="center"] a'),
            `${template.id} bulletproof CTA`,
          ).not.toBeNull();
        }
      }
    },
    120_000,
  );
});
