import type { LegalDoc } from "./types";
import { contactLine } from "./shared";

export const claimsPolicy: LegalDoc = {
  slug: "claims-policy",
  name: "Claims policy",
  title: "Claims policy",
  description:
    "What to do if a JMS shipment is lost, damaged or delayed: who can claim, time limits, the evidence we need, how claims are assessed and how compensation is paid.",
  summary:
    "If your shipment is lost or damaged while in our care, we want to put it right quickly. This policy explains who can claim, how and when to claim, what we need from you, how we decide and what we pay.",
  image: { src: "/images/hero/warehouse-operations-in-golden-light.jpg", alt: "Parcels on shelves in a warehouse" },
  sections: [
    {
      id: "what-you-can-claim-for",
      heading: "What you can claim for",
      body: [
        {
          list: [
            "Loss: the shipment, or part of it, did not arrive and cannot be found.",
            "Damage: the contents arrived broken, crushed, wet or otherwise damaged.",
            "Missing contents: the box arrived but items are missing.",
          ],
        },
        "Delays on their own are not usually covered, because transit times are estimates. If a service with a guaranteed delivery time arrives late, a refund of the service charge may apply.",
        {
          placeholder:
            "[PLACEHOLDER: confirm whether any JMS service carries a delivery-time guarantee and the remedy]",
        },
      ],
    },
    {
      id: "who-can-claim",
      heading: "Who can claim",
      body: [
        "The person or business that booked and paid for the shipment makes the claim. The receiver can report damage at delivery, but the claim itself is handled with the sender unless the sender agrees otherwise in writing.",
      ],
    },
    {
      id: "time-limits",
      heading: "Time limits",
      body: [
        {
          list: [
            "Visible damage: note it with the rider at delivery if you can, and report it as soon as possible.",
            "Hidden damage or missing contents: report soon after delivery, before the item is used or altered.",
            "Loss: report once the shipment is overdue and our support team has confirmed it cannot be found.",
          ],
        },
        {
          placeholder:
            "[PLACEHOLDER: claim notification and filing deadlines in days for damage, missing contents and loss]",
        },
      ],
    },
    {
      id: "how-to-claim",
      heading: "How to make a claim",
      body: [
        {
          ordered: [
            "Sign in and open the shipment, then choose Report a problem. You can also contact support with your tracking ID.",
            "Tell us what happened and which items are affected.",
            "Upload photos of the outer box, the inside packaging and the damaged items.",
            "Add proof of value, such as a receipt or invoice.",
            "Keep the box, packaging and items until the claim is settled. We may ask to inspect them.",
          ],
        },
        "You will get a claim reference and can follow its progress in your account.",
      ],
    },
    {
      id: "evidence",
      heading: "The evidence we look at",
      body: [
        "Every shipment has a complete, unchangeable tracking history: each scan, handover and status change, with time and place. We combine that with the proof of delivery (code, signature or photo), check-in weights, photos and your evidence to work out what happened.",
      ],
    },
    {
      id: "assessment",
      heading: "How claims are assessed",
      body: [
        "Our claims team reviews the evidence and may contact you, the receiver, the rider or the partner who carried the shipment. We aim to give you a decision quickly and will keep you updated.",
        "We may decline or reduce a claim where:",
        {
          list: [
            "the item was prohibited, or restricted and not declared;",
            "the contents or value were described incorrectly;",
            "the packing was not adequate for normal handling;",
            "the damage was caused by the nature of the item (for example, perishable goods spoiling) or by customs inspection;",
            "the delivery was confirmed with a valid code, signature or photo and there was no sign of damage at handover.",
          ],
        },
        { placeholder: "[PLACEHOLDER: target response and settlement times]" },
      ],
    },
    {
      id: "compensation",
      heading: "What we pay",
      body: [
        "Compensation is based on the declared value or the actual cost of repair or replacement, whichever is lower, up to the liability limit for your shipment. If you bought additional cover, the cover level applies instead.",
        "Where a claim is approved, we may also refund the shipping charge for the affected items.",
        {
          placeholder:
            "[PLACEHOLDER: standard liability limit per shipment or per kilogram, and optional cover levels and prices]",
        },
      ],
    },
    {
      id: "payment-of-claims",
      heading: "How compensation is paid",
      body: [
        "Approved claims are paid to your JMS wallet or to your bank account. Wallet credits appear in your ledger and can be used for future shipments.",
        { placeholder: "[PLACEHOLDER: payout methods and timelines for approved claims]" },
      ],
    },
    {
      id: "not-happy",
      heading: "If you disagree with the decision",
      body: [
        `You can ask for a review by replying to your claim with any new information. A senior member of the team who was not involved in the first decision will look at it again. ${contactLine}`,
      ],
    },
  ],
};
