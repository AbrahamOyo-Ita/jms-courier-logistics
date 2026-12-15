import { describe, expect, it } from "vitest";

import { PROHIBITED_ITEMS_SEED, prohibitedItemSchema, type ProhibitedItem } from "./prohibited-items";
import { normaliseDescription, phraseRegex, screenDescription, screeningOutcome } from "./screen";
import { filterProhibitedItems } from "./filter";

const list = PROHIBITED_ITEMS_SEED;
const ids = (text: string) => screenDescription(text, list).map((m) => m.id);
const outcome = (text: string) => screeningOutcome(screenDescription(text, list));

describe("seed list", () => {
  it("parses, has unique ids and is marked as a draft", () => {
    expect(list.length).toBeGreaterThanOrEqual(15);
    expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
    expect(list.every((i) => i.placeholder)).toBe(true);
  });

  it("covers both severities and the core courier categories", () => {
    const all = list.map((i) => i.id);
    for (const id of [
      "weapons-ammunition",
      "explosives-fireworks",
      "flammable-liquids-gases",
      "illegal-drugs",
      "counterfeit-goods",
      "live-animals",
      "currency-negotiables",
      "human-remains",
      "hazardous-chemicals",
      "lithium-batteries",
      "perishables",
    ]) {
      expect(all).toContain(id);
    }
    expect(list.find((i) => i.id === "lithium-batteries")?.severity).toBe("restricted");
    expect(list.find((i) => i.id === "perishables")?.severity).toBe("restricted");
  });

  it("rejects keywords with punctuation or capitals", () => {
    const bad = { ...list[0], keywords: ["Li-ion"] };
    expect(prohibitedItemSchema.safeParse(bad).success).toBe(false);
  });

  it("every keyword matches itself (no unreachable keywords)", () => {
    for (const item of list) {
      for (const kw of item.keywords) {
        expect(screenDescription(kw, [item]).length, `${item.id}: ${kw}`).toBe(1);
      }
    }
  });
});

describe("normaliseDescription", () => {
  it("lower-cases and strips punctuation and accents", () => {
    expect(normaliseDescription("  Li-ion BATTERY, (spare)! ")).toBe("li ion battery spare");
    expect(normaliseDescription("Crème brûlée")).toBe("creme brulee");
    expect(normaliseDescription("Men’s shoes")).toBe("mens shoes");
  });
});

describe("phraseRegex", () => {
  it("matches simple plurals on the last word", () => {
    expect(phraseRegex("battery").test("batteries")).toBe(true);
    expect(phraseRegex("box").test("boxes")).toBe(true);
    expect(phraseRegex("gun").test("guns")).toBe(true);
    expect(phraseRegex("power bank").test("two power banks")).toBe(true);
  });
  it("needs whole words", () => {
    expect(phraseRegex("gun").test("gunny sack")).toBe(false);
    expect(phraseRegex("gun").test("begun")).toBe(false);
    expect(phraseRegex("cash").test("cashew nuts")).toBe(false);
  });
});

describe("screenDescription: true positives", () => {
  it.each([
    ["Pistol and 2 boxes of ammo", "weapons-ammunition"],
    ["FIREWORKS for new year", "explosives-fireworks"],
    ["Bangers and sparklers", "explosives-fireworks"],
    ["20 litres of petrol in jerrycan", "flammable-liquids-gases"],
    ["Cooking gas cylinder (empty)", "flammable-liquids-gases"],
    ["Indian hemp", "illegal-drugs"],
    ["Counterfeit Gucci bags", "counterfeit-goods"],
    ["Live chickens", "live-animals"],
    ["Pangolin scales", "wildlife-products"],
    ["Cash, USD 5000", "currency-negotiables"],
    ["Cremated remains of my father", "human-remains"],
    ["Sulphuric acid for car battery", "hazardous-chemicals"],
  ])("%s → %s (prohibited)", (text, id) => {
    expect(ids(text)).toContain(id);
    expect(outcome(text)).toBe("prohibited");
  });

  it.each([
    ["Two power banks", "lithium-batteries"],
    ["Spare Li-ion batteries for drone", "lithium-batteries"],
    ["Frozen fish, 10kg", "perishables"],
    ["Tramadol tablets", "medicines"],
    ["6 bottles of red wine", "alcohol-tobacco"],
    ["Perfume gift set", "perfumes-aerosols"],
    ["Toy gun for my son", "replica-weapons"],
    ["Hot glue gun and stun gun", "replica-weapons"],
    ["Gold jewellery", "valuables"],
    ["International passport for visa", "identity-documents"],
  ])("%s → %s (restricted)", (text, id) => {
    expect(ids(text)).toContain(id);
    expect(outcome(text)).toBe("restricted");
  });

  it("reports every entry that fires, prohibited first", () => {
    const matches = screenDescription("Perfume, power bank and a pistol", list);
    expect(matches[0].id).toBe("weapons-ammunition");
    expect(matches.map((m) => m.id)).toEqual(["weapons-ammunition", "lithium-batteries", "perfumes-aerosols"]);
    expect(matches[0].keywords).toEqual(["pistol"]);
  });

  it("lists every keyword that matched in an entry", () => {
    const [m] = screenDescription("rifle and bullets", list);
    expect(m.keywords).toEqual(["rifle", "bullet"]);
  });
});

describe("screenDescription: no false positives", () => {
  it.each([
    "Gunny sack of rice",
    "Begun knitting set",
    "Hot glue gun",
    "Massage gun",
    "Cashew nuts, 2kg",
    "Printer ink cartridge",
    "HP toner cartridges",
    "Hyaluronic acid serum",
    "Salicylic acid face wash",
    "Bleaching cream",
    "Bullet journal and pens",
    "Ivory colour lace fabric",
    "Wine colour aso-oke",
    "Ginger and garlic powder",
    "Fuel filter for Toyota Corolla",
    "Money clip",
    "Lighter weight laptop bag",
    "Flared jeans",
    "Dried fish and crayfish",
    "Phone case and screen protector",
    "Ankara fabric, 6 yards",
    "Children's books",
    "",
    "   ",
  ])("%j is clear", (text) => {
    expect(screenDescription(text, list)).toEqual([]);
    expect(outcome(text)).toBe("clear");
  });

  it("an exception only suppresses its own entry", () => {
    // "stun gun" is an exception for real weapons but a keyword for replicas.
    expect(ids("stun gun")).toEqual(["replica-weapons"]);
  });

  it("still catches a keyword next to an exception", () => {
    expect(ids("glue gun and a real gun")).toContain("weapons-ammunition");
  });

  it("ignores inactive entries", () => {
    const inactive: ProhibitedItem[] = list.map((i) => ({ ...i, isActive: false }));
    expect(screenDescription("pistol", inactive)).toEqual([]);
  });
});

describe("filterProhibitedItems", () => {
  it("filters by severity", () => {
    const r = filterProhibitedItems(list, { severity: "restricted" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((i) => i.severity === "restricted")).toBe(true);
  });

  it("searches categories, examples and keywords", () => {
    expect(filterProhibitedItems(list, { query: "power bank" }).map((i) => i.id)).toEqual(["lithium-batteries"]);
    expect(filterProhibitedItems(list, { query: "FIREWORK" }).map((i) => i.id)).toContain("explosives-fireworks");
    expect(filterProhibitedItems(list, { query: "zzzz" })).toEqual([]);
  });

  it("puts prohibited rows before restricted rows", () => {
    const r = filterProhibitedItems(list, {});
    const firstRestricted = r.findIndex((i) => i.severity === "restricted");
    expect(r.slice(firstRestricted).every((i) => i.severity === "restricted")).toBe(true);
  });
});
