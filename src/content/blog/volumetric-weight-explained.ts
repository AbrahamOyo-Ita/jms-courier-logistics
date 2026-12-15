import { TIER_META } from "@/lib/network/types";
import { volumetricGrams } from "@/lib/pricing/engine";
import type { BlogArticle } from "./types";

/** Worked example: a 50 × 40 × 30 cm box weighing 6 kg. Numbers come from the pricing engine. */
const box = { l: 50, w: 40, h: 30, actualKg: 6 };
const cm3 = box.l * box.w * box.h;
const kg = (divisor: number) => volumetricGrams(box.l, box.w, box.h, divisor) / 1000;
const fmt = (n: number) => n.toLocaleString("en-NG", { maximumFractionDigits: 2 });

const air = TIER_META.air_express.volumetricDivisor ?? 5000;
const express = TIER_META.express.volumetricDivisor ?? 5000;
const road = TIER_META.road.volumetricDivisor ?? 4000;
const standard = TIER_META.standard.volumetricDivisor ?? 4000;

export const volumetricWeightExplained: BlogArticle = {
  slug: "volumetric-weight-explained",
  intro:
    "A big box of pillows and a small box of books can weigh the same, but the pillows take up far more space in a van, a truck or an aircraft hold. Volumetric weight is how couriers price that space fairly. Here is how it works at JMS, with a worked example.",
  takeaways: [
    "Volumetric weight = length × width × height in cm, divided by the service's divisor.",
    `JMS uses ${fmt(air)} for ${TIER_META.air_express.label} and ${TIER_META.express.label}, and ${fmt(road)} for ${TIER_META.road.label} and ${TIER_META.standard.label}.`,
    "You pay on the chargeable weight: the greater of actual and volumetric weight.",
    `${TIER_META.sea.label} is priced per cubic metre instead.`,
    "A smaller box is the easiest way to lower your price.",
  ],
  sections: [
    {
      id: "what-it-is",
      heading: "What volumetric weight is",
      body: [
        "Every vehicle has two limits: how much weight it can carry and how much space it has. Light, bulky parcels fill the space long before they reach the weight limit. Volumetric weight (also called dimensional weight) turns the space a parcel takes up into a weight, so bulky parcels and heavy parcels are priced on the same scale.",
        "It is used across the courier industry. What changes from company to company, and from service to service, is the divisor.",
      ],
    },
    {
      id: "the-formula",
      heading: "The formula",
      body: [
        "Measure the packed box at its longest points, in centimetres, then:",
        { note: "Volumetric weight (kg) = length × width × height ÷ divisor", title: "Volumetric weight" },
        "The divisor depends on the service you choose:",
        {
          list: [
            `${TIER_META.express.label} (local and nationwide): ${fmt(express)}`,
            `${TIER_META.standard.label} (local and nationwide, by road): ${fmt(standard)}`,
            `${TIER_META.air_express.label} (international by air): ${fmt(air)}`,
            `${TIER_META.road.label} (cross-border by road): ${fmt(road)}`,
            `${TIER_META.sea.label}: priced per cubic metre (CBM), no divisor`,
          ],
        },
        "A smaller divisor gives a higher volumetric weight, so the same box counts as heavier on road services than on air services. Per-kilogram rates also differ by service, so compare the options side by side in your quote before you choose.",
      ],
    },
    {
      id: "chargeable-weight",
      heading: "Chargeable weight: the number you pay on",
      body: [
        "Once we know both weights, we use whichever is greater. This is the chargeable weight.",
        {
          list: [
            "Heavy, compact parcel (books, tiles, machine parts): actual weight wins.",
            "Light, bulky parcel (pillows, wigs in boxes, lampshades, empty containers): volumetric weight wins.",
          ],
        },
        "If you send several parcels in one shipment, each piece is worked out on its own and the chargeable weights are added together. One oversized box cannot hide inside the total weight of the others.",
      ],
    },
    {
      id: "worked-example",
      heading: "A worked example",
      body: [
        `Say you pack clothes into a box that measures ${box.l} × ${box.w} × ${box.h} cm and weighs ${box.actualKg} kg.`,
        {
          ordered: [
            `Volume: ${box.l} × ${box.w} × ${box.h} = ${fmt(cm3)} cm³.`,
            `By ${TIER_META.air_express.label}: ${fmt(cm3)} ÷ ${fmt(air)} = ${fmt(kg(air))} kg volumetric.`,
            `By ${TIER_META.road.label}: ${fmt(cm3)} ÷ ${fmt(road)} = ${fmt(kg(road))} kg volumetric.`,
            `Actual weight is ${box.actualKg} kg, so the chargeable weight is ${fmt(Math.max(box.actualKg, kg(air)))} kg by air and ${fmt(Math.max(box.actualKg, kg(road)))} kg by road.`,
          ],
        },
        `Now repack the same clothes, rolled tightly, into a ${box.l} × ${box.w} × 15 cm box. The volumetric weight halves to ${fmt(volumetricGrams(box.l, box.w, 15, air) / 1000)} kg by air. Same goods, smaller box, lower price.`,
      ],
    },
    {
      id: "sea-cargo",
      heading: "How sea cargo is different",
      body: [
        `${TIER_META.sea.label} is priced by volume in cubic metres (CBM). One CBM is a space 100 cm × 100 cm × 100 cm, or 1,000,000 cm³.`,
        `Divide your total volume in cm³ by 1,000,000 to get CBM. The ${box.l} × ${box.w} × ${box.h} cm box above is ${fmt(cm3 / 1_000_000)} CBM.`,
        "Sea suits large, heavy shipments where speed matters less than cost: furniture, machinery, building materials and bulk stock.",
      ],
    },
    {
      id: "how-to-measure",
      heading: "How to measure correctly",
      body: [
        {
          ordered: [
            "Pack and seal the box first. Measure the box, not the item.",
            "Measure the longest point on each side, including any bulge from overfilling.",
            "Round each measurement up to the next whole centimetre.",
            "Weigh the packed box on a flat scale, or weigh yourself holding it and subtract your own weight.",
          ],
        },
        "Your parcel is weighed and measured again when it is checked in at the hub. Accurate numbers at booking keep your quote accurate.",
      ],
    },
    {
      id: "lower-your-cost",
      heading: "Five ways to lower your chargeable weight",
      body: [
        {
          list: [
            "Use the smallest box that fits the item and its padding.",
            "Roll or vacuum-pack clothes and fabric.",
            "Remove retail packaging that adds bulk but no protection.",
            "Combine small items into one well-packed box rather than many half-empty ones.",
            "For bulky, non-urgent goods, compare road and sea with air before you book.",
          ],
        },
      ],
    },
    {
      id: "rest-of-the-price",
      heading: "What else goes into the price",
      body: [
        "Chargeable weight is the main driver, but not the only one. Every JMS quote is worked out the same way for everyone: a base rate for the route and service, the chargeable weight times the per-kilogram rate, a fuel surcharge, and for international shipments a customs handling fee. A minimum charge applies to very small parcels.",
        "The quote shows each line before you pay, and it is locked for a set time once issued.",
      ],
    },
  ],
  tools: [
    { href: "/ship", label: "Get a quote", body: "Try your own box sizes and compare services side by side." },
    { href: "/pricing", label: "How pricing works", body: "Every line of a JMS quote, explained." },
    { href: "/blog/how-to-pack-a-parcel", label: "Packing guide", body: "Pack tighter and pay less." },
  ],
};
