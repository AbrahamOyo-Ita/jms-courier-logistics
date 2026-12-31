import { describe, expect, it } from "vitest";

import { accountBookingSchema } from "@/lib/merchant/booking-schema";
import { walkInBooking, walkInParcels, walkInQuoteSchema, walkInSchema } from "./walk-in";

const cities = [
  { id: "lagos", name: "Lagos", countryCode: "NG" },
  { id: "accra", name: "Accra", countryCode: "GH" },
];
const schema = walkInSchema(cities);
const form = {
  from: { name: "Ada Obi", phone: "0803 123 4567", email: "", address: "12 Allen Avenue", cityId: "lagos" },
  to: {
    name: "Kofi Mensah",
    phone: "024 123 4567",
    email: "kofi@example.com",
    address: "4 Ring Road",
    cityId: "accra",
  },
  parcels: [
    {
      pieces: "2",
      weightKg: "1.5",
      lengthCm: "30",
      widthCm: "20",
      heightCm: "10",
      contents: "Shoes",
      value: "45,000.50",
    },
  ],
  method: "cash",
  receipt: "",
  termsAccepted: true,
  dutiesAccepted: true,
};
const errors = (change: object) => {
  const r = schema.safeParse({ ...form, ...change });
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("walk-in booking form", () => {
  it("becomes a booking the shared schema accepts, with each phone read in its own country", () => {
    const booking = walkInBooking(schema.parse(form), "standard", cities);
    expect(accountBookingSchema.safeParse(booking).success).toBe(true);
    expect(booking.pickupAddress.phone).toBe("+2348031234567");
    expect(booking.deliveryAddress).toMatchObject({ phone: "+233241234567", city: "Accra", countryCode: "GH" });
    expect(booking.handover).toBe("drop_off");
    expect(booking.parcels[0]).toMatchObject({ quantity: 2, weightKg: 1.5 });
    expect(booking.parcels[0]!.items[0]!.declaredValueMinor).toBe(4_500_050);
  });

  it("asks for a reference unless the money is cash", () => {
    expect(errors({ method: "transfer" })).toEqual(["receipt"]);
    expect(errors({ method: "pos", receipt: "1 2 3" })).toEqual(["receipt"]);
    expect(errors({ method: "pos", receipt: "512345678901" })).toEqual([]);
    expect(errors({ method: "credit" })).toEqual(["method"]);
  });

  it("reports every missing detail at once", () => {
    const nobody = { name: "", phone: "12", email: "x", address: "", cityId: "" };
    expect(errors({ from: nobody, termsAccepted: false })).toEqual([
      "from.name",
      "from.phone",
      "from.email",
      "from.address",
      "from.cityId",
      "termsAccepted",
    ]);
    const typed = form.parcels[0]!;
    expect(errors({ parcels: [{ ...typed, value: "about 5k", weightKg: "", pieces: "1.5" }] })).toEqual([
      "parcels.0.pieces",
      "parcels.0.weightKg",
      "parcels.0.value",
    ]);
  });

  it("can be priced before the contents are typed", () => {
    const q = walkInQuoteSchema.parse({
      fromCityId: "lagos",
      toCityId: "accra",
      parcels: [{ ...form.parcels[0], contents: "", value: "" }],
    });
    expect(walkInParcels(q.parcels)[0]).toMatchObject({ quantity: 2, items: [] });
  });
});
