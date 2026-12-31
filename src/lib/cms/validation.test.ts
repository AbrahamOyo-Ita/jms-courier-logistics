import { describe, expect, it } from "vitest";
import { cmsCollection, CMS_COLLECTIONS, isPlaceholderRow, slugify, snake } from "./collections";
import { schemaFor } from "./validation";

const hero = cmsCollection("hero-slides")!;
const logos = cmsCollection("partner-logos")!;
const rules = cmsCollection("prohibited-items")!;
const insurance = cmsCollection("insurance")!;

describe("CMS validation", () => {
  it("accepts a hero slide with a site image or an uploaded file, and nothing else", () => {
    const base = { alt: "Rider", eyebrow: "Local", headline: "Fast", sub: "Same day", placeholder: false };
    expect(schemaFor(hero).safeParse({ ...base, image: "/images/hero/a.jpg" }).success).toBe(true);
    expect(
      schemaFor(hero).safeParse({
        ...base,
        image: "https://abc.supabase.co/storage/v1/object/public/cms-media/hero-slides/x.webp",
      }).success,
    ).toBe(true);
    expect(schemaFor(hero).safeParse({ ...base, image: "https://evil.example/x.jpg" }).success).toBe(false);
    expect(schemaFor(hero).safeParse({ ...base, image: "javascript:alert(1)" }).success).toBe(false);
    expect(schemaFor(hero).safeParse({ ...base, image: "/images/a.jpg", headline: "" }).success).toBe(false);
  });

  it("turns empty optional fields into null and requires https links", () => {
    const ok = schemaFor(logos).safeParse({ name: "Partner", logo_url: "", href: "", placeholder: true });
    expect(ok.success && ok.data).toMatchObject({ logo_url: null, href: null });
    expect(
      schemaFor(logos).safeParse({ name: "P", logo_url: "", href: "http://x.com", placeholder: false }).success,
    ).toBe(false);
  });

  it("normalises prohibited-item keywords and country codes", () => {
    const r = schemaFor(rules).safeParse({
      category: "Weapons",
      severity: "prohibited",
      keywords: ["Gun", "Rifle"],
      items: [],
      exceptions: ["Toy Gun"],
      note: "",
      country_codes: ["ng", "gh"],
      placeholder: false,
    });
    expect(r.success && r.data).toMatchObject({
      keywords: ["gun", "rifle"],
      exceptions: ["toy gun"],
      country_codes: ["NG", "GH"],
    });
    expect(
      schemaFor(rules).safeParse({
        category: "X",
        severity: "prohibited",
        keywords: [],
        items: [],
        exceptions: [],
        note: "",
        country_codes: [],
        placeholder: false,
      }).success,
    ).toBe(false);
    expect(
      schemaFor(rules).safeParse({
        category: "X",
        severity: "banned",
        keywords: ["a"],
        items: [],
        exceptions: [],
        note: "",
        country_codes: [],
        placeholder: false,
      }).success,
    ).toBe(false);
    const everywhere = schemaFor(rules).safeParse({
      category: "X",
      severity: "restricted",
      keywords: ["a"],
      items: [],
      exceptions: [],
      note: "",
      country_codes: [],
      placeholder: false,
    });
    expect(everywhere.success && everywhere.data.country_codes).toBeNull();
  });

  it("keeps money as integer minor units and bounds the premium", () => {
    expect(
      schemaFor(insurance).safeParse({
        name: "Basic",
        currency: "NGN",
        premium_bps: 150,
        max_cover_minor: 5_000_000,
        placeholder: true,
      }).success,
    ).toBe(true);
    expect(
      schemaFor(insurance).safeParse({
        name: "Basic",
        currency: "NGN",
        premium_bps: 150,
        max_cover_minor: 50.5,
        placeholder: true,
      }).success,
    ).toBe(false);
    expect(
      schemaFor(insurance).safeParse({
        name: "Basic",
        currency: "NGN",
        premium_bps: 20000,
        max_cover_minor: 1,
        placeholder: true,
      }).success,
    ).toBe(false);
  });

  it("every collection has a title field and unique key", () => {
    expect(new Set(CMS_COLLECTIONS.map((c) => c.key)).size).toBe(CMS_COLLECTIONS.length);
    for (const c of CMS_COLLECTIONS) expect(c.fields.some((f) => f.name === c.titleField)).toBe(true);
  });

  it("slugifies titles and snake-cases seed keys", () => {
    expect(slugify("Same-day delivery in Lagos!")).toBe("same-day-delivery-in-lagos");
    expect(slugify("Èlé ọ̀jà")).toBe("ele-oja");
    expect(slugify("!!!")).toBe("item");
    expect(snake("logoUrl")).toBe("logo_url");
  });

  it("decides placeholder status from the content, not a checkbox", () => {
    expect(isPlaceholderRow(cmsCollection("stats")!, { value: "[PLACEHOLDER]", label: "Parcels" })).toBe(true);
    expect(isPlaceholderRow(cmsCollection("stats")!, { value: "25,000+", label: "Parcels" })).toBe(false);
    expect(isPlaceholderRow(hero, { image: "/images/hero/a.jpg", headline: "x" })).toBe(true);
    expect(
      isPlaceholderRow(hero, { image: "https://a.supabase.co/storage/v1/object/public/cms-media/hero-slides/a.webp" }),
    ).toBe(false);
    expect(isPlaceholderRow(cmsCollection("careers")!, { location: "Lagos", requirements: ["[PLACEHOLDER: x]"] })).toBe(
      true,
    );
  });

  it("stores the counting option for stats", () => {
    const r = schemaFor(cmsCollection("stats")!).safeParse({
      value: "0",
      label: "Parcels delivered",
      auto_source: "delivered_shipments",
    });
    expect(r.success && r.data.auto_source).toBe("delivered_shipments");
    const fixed = schemaFor(cmsCollection("stats")!).safeParse({ value: "98%", label: "On time", auto_source: "" });
    expect(fixed.success && fixed.data.auto_source).toBeNull();
  });
});
