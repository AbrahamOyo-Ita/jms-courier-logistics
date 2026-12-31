import { z } from "zod";

/**
 * The price list on /pricing: which routes it shows and the box it prices. Staff edit it at
 * /admin/pricing. No price is stored here; every figure is worked out from the route's own
 * rate card (samplePrices), so the page can never disagree with checkout.
 */
export const priceExamplesSchema = z.object({
  parcel: z.object({
    actualKg: z.number({ error: "Enter the weight." }).min(0.01).max(1000),
    lengthCm: z.number({ error: "Enter the length." }).min(1).max(500),
    widthCm: z.number({ error: "Enter the width." }).min(1).max(500),
    heightCm: z.number({ error: "Enter the height." }).min(1).max(500),
  }),
  routes: z
    .array(z.object({ originCityId: z.string().min(1).max(60), destinationCityId: z.string().min(1).max(60) }))
    .min(1, "Show at least one route.")
    .max(12, "Show 12 routes at most, so the list stays easy to read.")
    .refine((r) => new Set(r.map((x) => `${x.originCityId}>${x.destinationCityId}`)).size === r.length, {
      message: "A route is listed twice.",
    }),
});
export type PriceExamples = z.infer<typeof priceExamplesSchema>;

/** One of each kind of route on the live network, until staff choose their own. */
export const DEFAULT_PRICE_EXAMPLES: PriceExamples = {
  parcel: { actualKg: 2, lengthCm: 30, widthCm: 20, heightCm: 15 },
  routes: [
    { originCityId: "calabar", destinationCityId: "calabar" },
    { originCityId: "lagos", destinationCityId: "ibadan" },
    { originCityId: "lagos", destinationCityId: "abuja" },
    { originCityId: "port-harcourt", destinationCityId: "kano" },
    { originCityId: "lagos", destinationCityId: "accra" },
    { originCityId: "accra", destinationCityId: "lagos" },
  ],
};
