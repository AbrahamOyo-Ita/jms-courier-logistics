import { z } from "zod";
import type { CmsCollection, CmsField } from "./collections";

/** Server-side validation for CMS rows, built from the same field definitions as the editor. */

/** A site path (/images/…) or a file in our own Supabase Storage. */
export const imageAddress = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) =>
      /^\/[A-Za-z0-9/_.-]+$/.test(v) ||
      /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/cms-media\/[A-Za-z0-9/_.-]+$/.test(v),
    "Upload the image here, or use a path from the site's /images folder.",
  );

export function fieldSchema(f: CmsField): z.ZodType {
  switch (f.kind) {
    case "boolean":
      return z.boolean();
    case "number": {
      if (f.decimal) {
        const n = z
          .number({ error: `${f.label} must be a number.` })
          .min(f.min ?? 0)
          .max(f.max ?? 1_000_000);
        return f.required
          ? n
          : n
              .nullable()
              .optional()
              .transform((v) => v ?? null);
      }
      return z
        .number({ error: `${f.label} must be a number.` })
        .int()
        .min(f.min ?? 0)
        .max(f.max ?? 1_000_000);
    }
    case "money":
      return z
        .number({ error: `${f.label} must be an amount.` })
        .int()
        .min(0)
        .max(1_000_000_000_00);
    case "select":
      return z
        .enum((f.options ?? []).map((o) => o.value) as [string, ...string[]], {
          error: `Choose a ${f.label.toLowerCase()}.`,
        })
        .transform((v) => (v === "" ? null : v));
    case "date":
      return f.required
        ? z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
        : z
            .string()
            .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use a valid date.")
            .transform((v) => v || null);
    case "lines": {
      const list = z
        .array(z.string().trim().min(1).max(300))
        .max(f.max ?? 20)
        .min(f.min ?? 0, `${f.label.replace(/ \(.*$/, "")}: add at least ${f.min ?? 0}.`);
      if (f.name === "country_codes")
        return z
          .array(
            z
              .string()
              .trim()
              .toUpperCase()
              .regex(/^[A-Z]{2}$/, "Use two-letter country codes such as NG or GH."),
          )
          .max(30)
          .transform((v) => (v.length ? v : null));
      if (f.name === "keywords" || f.name === "exceptions") return list.transform((v) => v.map((k) => k.toLowerCase()));
      return list;
    }
    case "image":
      return f.required ? imageAddress : imageAddress.or(z.literal("")).transform((v) => v || null);
    default: {
      let s = z
        .string()
        .trim()
        .max(f.max ?? 2000);
      if (f.required) s = s.min(1, `${f.label} is required.`);
      if (f.name === "slug")
        return s.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lower-case letters, numbers and hyphens only.");
      if (f.name.endsWith("_email"))
        return s
          .refine((v) => v === "" || z.email().safeParse(v).success, `${f.label}: enter a valid email address.`)
          .transform((v) => v || null);
      if (f.name === "href")
        return s
          .refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "Use a full https:// link.")
          .transform((v) => v || null);
      return f.required ? s : s.transform((v) => v || null);
    }
  }
}

export function schemaFor(c: CmsCollection) {
  return z.object(Object.fromEntries(c.fields.map((f) => [f.name, fieldSchema(f)])));
}
