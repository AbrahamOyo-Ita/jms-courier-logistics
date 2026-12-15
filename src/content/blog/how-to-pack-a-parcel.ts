import type { BlogArticle } from "./types";

export const howToPackAParcel: BlogArticle = {
  slug: "how-to-pack-a-parcel",
  intro:
    "Most damage happens because of how a parcel was packed, not how it was carried. A parcel travelling by road, air or sea is lifted, stacked, scanned and moved many times. Pack it for that journey and it arrives the way it left.",
  takeaways: [
    "Use a strong box that fits the item with room for padding on every side.",
    "Fill every gap so nothing moves when you shake the box.",
    "Tape every seam in an H pattern and remove old labels.",
    "Seal liquids in a leak-proof bag, and check the prohibited items list first.",
    "Measure and weigh the packed box: that is what your price is based on.",
  ],
  sections: [
    {
      id: "choose-the-right-box",
      heading: "Choose the right box",
      body: [
        "Start with a rigid, clean box with all its flaps intact. A box that has already travelled once has lost much of its strength, so reuse only boxes that are still firm at the corners.",
        {
          list: [
            "Double-wall corrugated boxes for heavy items, electronics and anything fragile.",
            "Single-wall boxes for light, soft goods like clothes and fabric.",
            "Padded envelopes or document wallets for papers, so they stay flat.",
            "Leave about 5 cm of space on every side of the item for padding.",
          ],
        },
        "Avoid a box that is much bigger than the item. Extra space means more padding, more movement and a higher volumetric weight, so you pay to ship air.",
      ],
    },
    {
      id: "wrap-each-item",
      heading: "Wrap each item on its own",
      body: [
        "If you are sending several things in one box, wrap each one separately so they cannot knock against each other.",
        {
          ordered: [
            "Wrap the item in two or three layers of bubble wrap, bubbles facing in.",
            "Protect corners and edges with extra wrap or cardboard corners.",
            "Put small loose parts (cables, screws, chargers) in a sealed bag taped to the main item.",
            "Place the heaviest item at the bottom, in the centre of the box.",
          ],
        },
      ],
    },
    {
      id: "fill-the-gaps",
      heading: "Fill every gap",
      body: [
        "Use crumpled paper, foam peanuts, air pillows or cut cardboard to fill the space around the items. Close the box and shake it gently. If you hear or feel anything move, add more filling.",
        {
          note: "Clothes and towels make poor padding for heavy or hard items: they compress and let the item move. Use them only for soft goods.",
          title: "Good to know",
        },
      ],
    },
    {
      id: "fragile-items",
      heading: "Glass, ceramics and electronics",
      body: [
        "Fragile items need the box-in-a-box method: pack the item in a small box with padding, then put that box inside a larger box with at least 5 cm of padding all round.",
        {
          list: [
            "Glassware and ceramics: wrap each piece, fill hollow items (cups, vases) with paper, and stand plates on their edge.",
            "Phones, laptops and tablets: switch them off, use the original box if you have it, and pad the screen side.",
            "TVs and monitors: protect the screen with cardboard and keep them upright.",
            "Mark the box FRAGILE, but pack as if nobody will read the label.",
          ],
        },
        "Electronics with a battery fitted inside are normally fine. Loose or spare lithium batteries and power banks are restricted items and need review before they are accepted.",
      ],
    },
    {
      id: "liquids-and-food",
      heading: "Liquids, creams and food",
      body: [
        "Screw lids on tightly, tape around each lid and put every container in its own sealed plastic bag. Pack liquids upright in the middle of the box with absorbent padding around them.",
        "Dry, sealed foods such as garri, dried fish in vacuum packs, spices and snacks travel well when packed tightly. Fresh, frozen or cooked food is a restricted item and may spoil on the way.",
        "Perfumes, aerosols and nail polish contain flammable liquids or gas. They are restricted, especially by air. Check before you book.",
      ],
    },
    {
      id: "seal-and-label",
      heading: "Seal and label the box",
      body: [
        {
          ordered: [
            "Tape the top and bottom seams, then across both edges in an H pattern. Use 48 mm packing tape, not masking tape or sellotape.",
            "Remove or cover every old label and barcode so only your JMS label can be scanned.",
            "Stick the JMS shipping label flat on the largest face of the box, away from seams and edges.",
            "Write the receiver's name and phone number inside the box too, in case the outer label is damaged.",
          ],
        },
        "Your label carries your tracking ID and a barcode. Every scan at pickup, at the hub and at delivery adds an event to your parcel's tracking history.",
      ],
    },
    {
      id: "measure-and-weigh",
      heading: "Measure and weigh after packing",
      body: [
        "Your price is based on the packed parcel, not the item inside. Measure the longest length, width and height of the closed box in centimetres and weigh it in kilograms.",
        "We charge on whichever is greater: the actual weight or the volumetric weight. Parcels are weighed and measured again when they are checked in at the hub, so accurate numbers at booking mean no surprises later.",
        "If the measured size or weight differs from your booking, the price is adjusted to match: you pay the difference, or the difference is refunded to your original payment.",
      ],
    },
    {
      id: "before-you-book",
      heading: "A last check before you book",
      body: [
        {
          list: [
            'Describe every item clearly (for example "2 cotton dresses, 1 pair of leather shoes"), not just "goods" or "personal items".',
            "Check the prohibited and restricted items list. Every description is screened before payment.",
            "Give the receiver's full address with a landmark and a working phone number.",
            "Keep photos of the item and the packed box. They help if you ever need to make a claim.",
          ],
        },
        "Need a box? Ask at your nearest JMS office what packing supplies it has.",
      ],
    },
  ],
  tools: [
    { href: "/ship", label: "Get a quote", body: "Enter your packed size and weight for an instant price." },
    {
      href: "/legal/prohibited-items",
      label: "Check an item",
      body: "See what we cannot carry and what needs review.",
    },
    { href: "/legal/claims-policy", label: "Claims policy", body: "What to do if something arrives damaged." },
  ],
};
