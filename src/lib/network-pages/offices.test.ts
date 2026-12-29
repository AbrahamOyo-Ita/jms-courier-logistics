import { describe, expect, it } from "vitest";

import { CITIES, OFFICES } from "@/lib/network/seed";
import { directionsUrl, officeLocalBusinessJsonLd } from "./offices";

const office = OFFICES[0];
const city = CITIES.find((c) => c.id === office.cityId);

describe("officeLocalBusinessJsonLd", () => {
  it("builds a LocalBusiness with the office address", () => {
    const ld = officeLocalBusinessJsonLd("https://example.com", office, city);
    expect(ld["@type"]).toBe("LocalBusiness");
    expect(ld.url).toBe(`https://example.com/network/offices/${office.slug}`);
    expect(ld.address).toMatchObject({
      streetAddress: "5 Akim Road",
      addressLocality: "Calabar",
      addressCountry: "NG",
    });
  });

  it("leaves out unconfirmed hours and approximate coordinates", () => {
    const ld = officeLocalBusinessJsonLd(
      "https://example.com",
      { ...office, hours: null, approximateLocation: true },
      city,
    );
    expect(ld).not.toHaveProperty("openingHours");
    expect(ld).not.toHaveProperty("geo");
  });

  it("includes confirmed hours and exact coordinates", () => {
    const ld = officeLocalBusinessJsonLd(
      "https://example.com",
      { ...office, hours: "Mo-Fr 08:00-18:00", approximateLocation: false },
      city,
    );
    expect(ld.openingHours).toBe("Mo-Fr 08:00-18:00");
    expect(ld.geo).toMatchObject({ latitude: office.lat });
  });
});

describe("directionsUrl", () => {
  it("encodes the address", () => {
    expect(directionsUrl(office)).toContain(encodeURIComponent(office.address));
  });
});
