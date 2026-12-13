import { describe, expect, it } from "vitest";

import { faqPageJsonLd, localBusinessJsonLd, organizationJsonLd, serializeJsonLd } from "./json-ld";

describe("JSON-LD", () => {
  it("organization has the head office and no placeholder contact data", () => {
    const org = organizationJsonLd("https://www.jmslogistics.com");
    expect(org["@type"]).toBe("Organization");
    expect(org.address).toMatchObject({
      streetAddress: "5 Akim Road",
      addressLocality: "Calabar",
      addressCountry: "NG",
    });
    expect(JSON.stringify(org)).not.toContain("PLACEHOLDER");
  });
  it("local business points at the Calabar office page and omits geo", () => {
    const lb = localBusinessJsonLd("https://x.test");
    expect(lb.url).toBe("https://x.test/network/offices/calabar");
    expect(lb).not.toHaveProperty("geo");
    expect(JSON.stringify(lb)).not.toContain("PLACEHOLDER");
  });
  it("FAQ page lists questions and answers", () => {
    const f = faqPageJsonLd([{ question: "Q?", answer: "A." }]);
    expect(f.mainEntity).toEqual([
      { "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "A." } },
    ]);
  });
  it("serialisation cannot break out of the script tag", () => {
    expect(serializeJsonLd({ x: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});
