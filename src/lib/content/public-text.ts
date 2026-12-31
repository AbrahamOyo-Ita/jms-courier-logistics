/**
 * What a visitor sees where JMS has not confirmed a fact yet. The "[PLACEHOLDER: …]" tag
 * stays in the content, so /admin/placeholders keeps listing it, but it never shows on the
 * public site: most tags are notes and are simply left out. Where a gap would look broken
 * (a table cell, "Opening hours: …"), a plain and true sentence stands in. As soon as staff
 * enter the real value, that shows instead.
 *
 * Never write a figure, a date or a promise here (CLAUDE.md §A5 rule 12).
 */
const STAND_INS: readonly (readonly [match: RegExp, text: string])[] = [
  [/\b(opening|office) hours\]$|: hours\]$/i, "Message us before you visit"],
  [/business team hours|support hours\]$|phone hours|whatsapp hours/i, "Message us any time and we'll reply"],
  [/^\[PLACEHOLDER: (phone|phone number)\]$/i, "Use our contact form"],
  [/\breview time\]$/i, "we'll email you as soon as it has been read"],
  [/insurance rate|insured value|standard liability without cover/i, "Shown before you pay"],
  [/shopping countries/i, "Send us the store link and we'll confirm"],
  [/receiving addresses|storage days before/i, "Confirmed with your request"],
  [/origin and destination ports|container options|warehouse locations|minimum order volume/i, "Ask our team"],
  [/maximum weight and size per shipment/i, "Ask us about large loads"],
  [/air weight limit|pickup coverage|cut-off time\]$/i, "Confirmed when you book"],
  [
    /service fee|rate card|consolidation fee|storage fee|receiving fee|returns fee|fee per order|minimum charge|port handling fees/i,
    "Included in your quote",
  ],
  [/contract rate structure|rider commission structure/i, "Agreed with you before you start"],
];

/** The sentences above, for the content editor. */
export const STAND_IN_TEXTS = [...new Set(STAND_INS.map(([, text]) => text))];

/** Null: leave the gap out altogether. */
export function publicText(token: string): string | null {
  return STAND_INS.find(([match]) => match.test(token))?.[1] ?? null;
}
