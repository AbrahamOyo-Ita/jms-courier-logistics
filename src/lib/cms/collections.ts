/**
 * Editable marketing collections for /admin/cms. One definition drives the editor form,
 * the server-side validation and the seed import, so the three never drift apart.
 * Column names are the database's (snake_case).
 */

import { CITIES, COUNTRIES } from "@/lib/network/seed";

const CITY_OPTIONS = CITIES.map((c) => ({ value: c.id, label: c.name }));

export type CmsField = {
  name: string;
  label: string;
  kind: "text" | "textarea" | "number" | "boolean" | "image" | "lines" | "date" | "select" | "money";
  required?: boolean;
  /** Text and lines: maximum length or count. Number: maximum value. */
  max?: number;
  /** Number: minimum value. Lines: minimum count. */
  min?: number;
  /** Number: allow decimals (coordinates). */
  decimal?: boolean;
  options?: { value: string; label: string }[];
  help?: string;
};

export type CmsCollection = {
  key: string;
  table: string;
  label: string;
  singular: string;
  description: string;
  /** Primary key column: generated from `titleField` for new rows. */
  idField: "id" | "slug";
  titleField: string;
  /** Column used for manual ordering (up/down). */
  orderField?: "sort_order";
  /** Column toggled by the "Live" switch. */
  liveField?: "is_active" | "is_approved" | "is_published";
  liveLabel?: string;
  canCreate: boolean;
  fields: CmsField[];
  publicPath: string;
  /** Content lives under /admin/cms; rules, options and offices under /admin/settings (super admin). */
  group: "content" | "settings";
};

export const CMS_COLLECTIONS: CmsCollection[] = [
  {
    key: "hero-slides",
    group: "content",
    table: "hero_slides",
    label: "Hero slides",
    singular: "slide",
    idField: "id",
    titleField: "headline",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Shown",
    canCreate: true,
    publicPath: "/",
    description:
      "The home page slideshow. Use landscape photos at least 1920px wide; real JMS work in African settings.",
    fields: [
      { name: "image", label: "Photo", kind: "image", required: true },
      { name: "alt", label: "Photo description (for screen readers)", kind: "text", required: true, max: 200 },
      { name: "eyebrow", label: "Eyebrow", kind: "text", required: true, max: 40 },
      { name: "headline", label: "Headline", kind: "text", required: true, max: 90 },
      { name: "sub", label: "Supporting line", kind: "textarea", required: true, max: 240 },
    ],
  },
  {
    key: "testimonials",
    group: "content",
    table: "testimonials",
    label: "Testimonials",
    singular: "testimonial",
    idField: "id",
    titleField: "author",
    orderField: "sort_order",
    liveField: "is_approved",
    liveLabel: "Approved",
    canCreate: true,
    publicPath: "/",
    description: "Approve a review only with the customer's written permission to publish it.",
    fields: [
      { name: "quote", label: "Review", kind: "textarea", required: true, max: 600 },
      { name: "author", label: "Customer name", kind: "text", required: true, max: 80 },
      { name: "role", label: "Role or company", kind: "text", max: 80 },
      { name: "location", label: "City", kind: "text", max: 80 },
    ],
  },
  {
    key: "stats",
    group: "content",
    table: "stats",
    label: "Stats",
    singular: "stat",
    idField: "id",
    titleField: "label",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Shown",
    canCreate: true,
    publicPath: "/",
    description: "Headline numbers. Publish only figures JMS can stand behind.",
    fields: [
      {
        name: "value",
        label: "Value",
        kind: "text",
        required: true,
        max: 20,
        help: "For example 25,000+ or 98%. For a counting stat, enter the figure before the platform went live (or 0).",
      },
      { name: "label", label: "Label", kind: "text", required: true, max: 60 },
      {
        name: "auto_source",
        label: "How it updates",
        kind: "select",
        options: [
          { value: "", label: "Fixed figure" },
          { value: "delivered_shipments", label: "This figure + every delivery completed on the platform" },
        ],
      },
    ],
  },
  {
    key: "partner-logos",
    group: "content",
    table: "partner_logos",
    label: "Partner logos",
    singular: "logo",
    idField: "id",
    titleField: "name",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Shown",
    canCreate: true,
    publicPath: "/partners",
    description:
      "Show a partner's logo only with their permission. PNG or WebP with a transparent background works best.",
    fields: [
      { name: "name", label: "Partner name", kind: "text", required: true, max: 80 },
      { name: "logo_url", label: "Logo", kind: "image" },
      { name: "href", label: "Website (https://…)", kind: "text", max: 300 },
    ],
  },
  {
    key: "faqs",
    group: "content",
    table: "faqs",
    label: "FAQs",
    singular: "question",
    idField: "id",
    titleField: "question",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Shown",
    canCreate: true,
    publicPath: "/faq",
    description: "Questions on the FAQ page. Featured questions also appear on the home page.",
    fields: [
      { name: "question", label: "Question", kind: "text", required: true, max: 200 },
      { name: "answer", label: "Answer", kind: "textarea", required: true, max: 2000 },
      {
        name: "category",
        label: "Category",
        kind: "text",
        required: true,
        max: 40,
        help: "Matches an existing FAQ group, for example shipping, payments, tracking.",
      },
      { name: "featured", label: "Featured on the home page", kind: "boolean" },
    ],
  },
  {
    key: "careers",
    group: "content",
    table: "job_openings",
    label: "Careers",
    singular: "job",
    idField: "slug",
    titleField: "title",
    liveField: "is_active",
    liveLabel: "Open",
    canCreate: true,
    publicPath: "/careers",
    description: "What JMS is hiring for.",
    fields: [
      { name: "title", label: "Job title", kind: "text", required: true, max: 100 },
      {
        name: "team",
        label: "Team",
        kind: "text",
        required: true,
        max: 60,
        help: "For example Operations or Customer care.",
      },
      {
        name: "employment_type",
        label: "Type of job",
        kind: "select",
        required: true,
        options: ["Full-time", "Part-time", "Contract", "Temporary", "Internship"].map((v) => ({ value: v, label: v })),
      },
      {
        name: "work_mode",
        label: "Where the work happens",
        kind: "select",
        required: true,
        options: [
          { value: "on_site", label: "At a JMS location" },
          { value: "hybrid", label: "Partly from home" },
          { value: "remote", label: "From home" },
        ],
      },
      {
        name: "location",
        label: "Location",
        kind: "text",
        required: true,
        max: 80,
        help: "As applicants read it, for example Calabar, Nigeria.",
      },
      { name: "city", label: "City", kind: "text", max: 80, help: "Google's job search places the job on this city." },
      {
        name: "country_code",
        label: "Country",
        kind: "select",
        options: [{ value: "", label: "Not set" }, ...COUNTRIES.map((c) => ({ value: c.code, label: c.name }))],
      },
      { name: "openings", label: "How many people", kind: "number", required: true, min: 1, max: 500 },
      {
        name: "salary",
        label: "Pay",
        kind: "text",
        max: 120,
        help: "For example ₦150,000 to ₦200,000 a month. Adverts that show pay get more applicants.",
      },
      {
        name: "closes_at",
        label: "Closing date",
        kind: "date",
        help: "The job leaves the site after this day. Leave empty to keep it open.",
      },
      { name: "summary", label: "About the job", kind: "textarea", required: true, max: 600 },
      { name: "responsibilities", label: "What they will do (one per line)", kind: "lines", max: 20 },
      { name: "requirements", label: "What they need (one per line)", kind: "lines", max: 20 },
      { name: "benefits", label: "Benefits (one per line)", kind: "lines", max: 20 },
      {
        name: "apply_email",
        label: "Send applications to",
        kind: "text",
        max: 160,
        help: "Leave empty to use the main JMS email.",
      },
      { name: "posted_at", label: "Posted on", kind: "date", required: true },
    ],
  },
  {
    key: "milestones",
    group: "content",
    table: "milestones",
    label: "Milestones",
    singular: "milestone",
    idField: "id",
    titleField: "title",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Shown",
    canCreate: true,
    publicPath: "/about",
    description: "The company timeline on the About page.",
    fields: [
      { name: "label", label: "Year or label", kind: "text", required: true, max: 30 },
      { name: "title", label: "Title", kind: "text", required: true, max: 100 },
      { name: "body", label: "Description", kind: "textarea", required: true, max: 500 },
    ],
  },
  {
    key: "team",
    group: "content",
    table: "team_members",
    label: "Leadership team",
    singular: "person",
    idField: "id",
    titleField: "name",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Shown",
    canCreate: true,
    publicPath: "/about",
    description: "People on the About page. Use photos only with their consent.",
    fields: [
      { name: "name", label: "Name", kind: "text", required: true, max: 80 },
      { name: "role", label: "Role", kind: "text", required: true, max: 80 },
      { name: "bio", label: "Short biography", kind: "textarea", required: true, max: 600 },
      { name: "photo", label: "Photo", kind: "image" },
    ],
  },
  {
    key: "blog",
    group: "content",
    table: "blog_posts",
    label: "Blog posts",
    singular: "post",
    idField: "slug",
    titleField: "title",
    liveField: "is_published",
    liveLabel: "Published",
    canCreate: false,
    publicPath: "/blog",
    description:
      "Article cards and publishing. Article bodies are maintained in the codebase, so new articles are added there first.",
    fields: [
      { name: "title", label: "Title", kind: "text", required: true, max: 140 },
      { name: "excerpt", label: "Excerpt", kind: "textarea", required: true, max: 300 },
      { name: "category", label: "Category", kind: "text", required: true, max: 40 },
      { name: "cover_image", label: "Cover image", kind: "image", required: true },
      { name: "cover_alt", label: "Cover description", kind: "text", required: true, max: 200 },
      { name: "published_at", label: "Publish date", kind: "date", required: true },
      { name: "read_minutes", label: "Reading time (minutes)", kind: "number", required: true, min: 1, max: 120 },
    ],
  },
  {
    key: "prohibited-items",
    group: "settings",
    table: "prohibited_items",
    label: "Prohibited items",
    singular: "rule",
    idField: "id",
    titleField: "category",
    orderField: "sort_order",
    liveField: "is_active",
    liveLabel: "Enforced",
    canCreate: true,
    publicPath: "/legal/prohibited-items",
    description:
      "The screener checks every item description against these keywords before payment. Prohibited blocks the booking; restricted sends it for review.",
    fields: [
      { name: "category", label: "Category", kind: "text", required: true, max: 160 },
      {
        name: "severity",
        label: "Severity",
        kind: "select",
        required: true,
        options: [
          { value: "prohibited", label: "Prohibited (booking blocked)" },
          { value: "restricted", label: "Restricted (needs review)" },
        ],
      },
      {
        name: "keywords",
        label: "Keywords to match (one per line)",
        kind: "lines",
        min: 1,
        max: 80,
        help: "Matched as whole words, case-insensitive.",
      },
      { name: "items", label: "Examples shown to customers (one per line)", kind: "lines", max: 40 },
      {
        name: "exceptions",
        label: "Allowed exceptions (one per line)",
        kind: "lines",
        max: 40,
        help: "Phrases that should not trigger this rule, for example “toy gun”.",
      },
      { name: "note", label: "Note shown to customers", kind: "textarea", max: 600 },
      {
        name: "country_codes",
        label: "Only for these countries (ISO codes, one per line; empty means everywhere)",
        kind: "lines",
        max: 30,
      },
    ],
  },
  {
    key: "insurance",
    group: "settings",
    table: "insurance_options",
    label: "Insurance options",
    singular: "option",
    idField: "id",
    titleField: "name",
    liveField: "is_active",
    liveLabel: "Offered",
    canCreate: true,
    publicPath: "/pricing",
    description:
      "Cover levels and premiums. Checkout does not offer insurance yet; these options are stored for when JMS confirms its cover terms.",
    fields: [
      { name: "name", label: "Name", kind: "text", required: true, max: 80 },
      {
        name: "currency",
        label: "Currency",
        kind: "select",
        required: true,
        options: [
          { value: "NGN", label: "NGN" },
          { value: "GHS", label: "GHS" },
        ],
      },
      {
        name: "premium_bps",
        label: "Premium (basis points of declared value; 150 = 1.5%)",
        kind: "number",
        required: true,
        min: 0,
        max: 10000,
      },
      { name: "max_cover_minor", label: "Maximum cover", kind: "money", required: true },
    ],
  },
  {
    key: "offices",
    group: "settings",
    table: "offices",
    label: "Offices and hubs",
    singular: "office",
    idField: "id",
    titleField: "name",
    liveField: "is_active",
    liveLabel: "Open",
    canCreate: true,
    publicPath: "/network",
    description:
      "JMS offices, hubs and drop-off points. Open offices appear on /network, /contact and the home page, and can be used for hub check-in, manifests and staff scopes.",
    fields: [
      { name: "name", label: "Name", kind: "text", required: true, max: 80, help: "For example: JMS Lagos hub" },
      {
        name: "slug",
        label: "Web address",
        kind: "text",
        required: true,
        max: 60,
        help: "Lower case and hyphens, used in /network/offices/<web address>",
      },
      {
        name: "kind",
        label: "Type",
        kind: "select",
        required: true,
        options: [
          { value: "head_office", label: "Head office" },
          { value: "hub", label: "Hub" },
          { value: "drop_off", label: "Drop-off point" },
        ],
      },
      { name: "city_id", label: "City", kind: "select", required: true, options: CITY_OPTIONS },
      { name: "address", label: "Street address", kind: "textarea", required: true, max: 300 },
      { name: "hours", label: "Opening hours", kind: "text", max: 120, help: "Leave empty until confirmed" },
      { name: "lat", label: "Latitude", kind: "number", decimal: true, min: -90, max: 90 },
      { name: "lng", label: "Longitude", kind: "number", decimal: true, min: -180, max: 180 },
      {
        name: "approximate_location",
        label: "Coordinates are approximate (shown as a city-centre pin, kept out of search results)",
        kind: "boolean",
      },
    ],
  },
];

export const cmsCollection = (key: string) => CMS_COLLECTIONS.find((c) => c.key === key) ?? null;

/** "Same-day delivery in Lagos!" → "same-day-delivery-in-lagos" */
export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "item"
  );
}

/**
 * Whether a saved row is still a stand-in. Computed, never ticked by hand: a row is
 * real once it has no "[PLACEHOLDER" text left and no bundled stand-in photo.
 */
export function isPlaceholderRow(c: CmsCollection, values: Record<string, unknown>): boolean {
  const texts = Object.values(values)
    .flatMap((v) => (Array.isArray(v) ? v : [v]))
    .filter((v): v is string => typeof v === "string");
  if (texts.some((t) => t.includes("[PLACEHOLDER"))) return true;
  // Hero photos shipped with the site are labelled stand-ins until JMS uploads its own.
  if (c.table === "hero_slides" && typeof values.image === "string" && values.image.startsWith("/images/")) return true;
  // An office pin that isn't on the real building is a stand-in until JMS confirms it.
  if (c.table === "offices" && (values.approximate_location === true || values.lat == null || values.lng == null))
    return true;
  return false;
}

export const snake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
