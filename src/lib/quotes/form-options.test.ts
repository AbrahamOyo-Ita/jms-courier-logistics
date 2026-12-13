import { describe, expect, it } from "vitest";

import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";
import { destinationChoices, originChoices, quoteFormOptions } from "./form-options";

const opts = quoteFormOptions({ countries: COUNTRIES, cities: CITIES, routes: ROUTES });

describe("quote form options", () => {
  it("never offers a city without an active route", () => {
    expect(opts.cities.map((c) => c.id)).not.toContain("kumasi");
    expect(originChoices(opts).cities.map((c) => c.id)).not.toContain("kumasi");
  });
  it("Ghana origins only reach Lagos", () => {
    const o = originChoices(opts, "GH");
    expect(o.cities.map((c) => c.id)).toEqual(["accra"]);
    const d = destinationChoices(opts, "accra");
    expect(d.countries.map((c) => c.code)).toEqual(["NG"]);
    expect(d.cities.map((c) => c.id)).toEqual(["lagos"]);
  });
  it("Calabar reaches Nigerian cities but not Ghana", () => {
    const d = destinationChoices(opts, "calabar");
    expect(d.countries.map((c) => c.code)).toEqual(["NG"]);
    expect(d.cities.map((c) => c.id)).toContain("calabar");
  });
  it("Lagos reaches Ghana", () => {
    expect(destinationChoices(opts, "lagos", "GH").cities.map((c) => c.id)).toEqual(["accra"]);
  });
  it("no origin means no destinations", () => {
    expect(destinationChoices(opts, undefined).cities).toEqual([]);
  });
});
