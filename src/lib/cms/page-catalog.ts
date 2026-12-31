import scanned from "@/content/page-text.json";
import { BLOG_ARTICLES } from "@/content/blog";
import { HELP_ARTICLES, HELP_CATEGORIES } from "@/content/help";
import { LEGAL_DOCS } from "@/content/legal";
import { SERVICES } from "@/content/services";
import { brand } from "@/lib/config/brand";
import { navTexts } from "@/lib/marketing/site-map";
import { STAND_IN_TEXTS } from "@/lib/content/public-text";
import { TIER_META } from "@/lib/network/types";
import { STATUS_META } from "@/lib/tracking/statuses";
import { SHARED_PAGE, pagePath } from "./page-keys";
import words from "./words.json";

/**
 * Every public page the content editor can change, and the wording on it. Page layouts come
 * from src/content/page-text.json (written by `pnpm content:scan`); services, articles and
 * legal documents are data already and are listed from their content files.
 * Server only in practice: it holds the whole site's text.
 */
export type TextKind = "heading" | "text" | "label" | "button" | "list" | "question" | "answer" | "alt" | "image";
export type TextItem = { text: string; kind: TextKind; max: number };
export type TextSection = { id: string; title: string; items: TextItem[] };
export type TextGroup = (typeof GROUPS)[number];
export type TextPage = {
  key: string;
  label: string;
  group: TextGroup;
  /** Where to see it, or null for wording used on many pages. */
  path: string | null;
  note?: string;
  /** The title and description Google shows, or null where the page has none of its own. */
  seo: { title: string; description: string } | null;
  sections: TextSection[];
};

export const GROUPS = [
  "Main pages",
  "Services",
  "Business",
  "Partners",
  "Company",
  "Help centre",
  "Blog",
  "Legal",
  "Everywhere",
] as const;

const LABELS: Record<string, { label: string; group: TextGroup; note?: string; path?: string }> = {
  home: { label: "Home", group: "Main pages" },
  ship: { label: "Ship goods", group: "Main pages" },
  track: { label: "Track a parcel", group: "Main pages" },
  "track/result": {
    label: "Tracking result",
    group: "Main pages",
    path: "/track",
    note: "Shown for every tracking ID.",
  },
  pricing: { label: "Pricing", group: "Main pages" },
  contact: { label: "Contact", group: "Main pages" },
  faq: { label: "FAQ", group: "Main pages", note: "The questions themselves are under Lists, FAQs." },
  services: { label: "All services", group: "Services" },
  "services/passenger-transport": { label: "Passenger Transport", group: "Services" },
  business: { label: "Business solutions", group: "Business" },
  "business/developers": { label: "API and integrations", group: "Business" },
  "business/developers/reference": { label: "API reference", group: "Business" },
  partners: { label: "Partner with JMS", group: "Partners" },
  "partners/riders": { label: "Become a rider", group: "Partners" },
  "partners/couriers": { label: "Courier companies", group: "Partners" },
  "partners/apply/rider": { label: "Rider application", group: "Partners" },
  "partners/apply/courier": { label: "Courier application", group: "Partners" },
  "partners/apply/operator": { label: "Transport operator application", group: "Partners" },
  "partners/apply/driver": { label: "Driver application", group: "Partners" },
  about: { label: "About JMS", group: "Company" },
  network: { label: "Network and offices", group: "Company" },
  "network/office": { label: "Office page", group: "Company", path: "/network", note: "Used by every office." },
  careers: { label: "Careers", group: "Company", note: "The jobs themselves are under Careers in the menu." },
  "careers/role": { label: "Job page", group: "Company", path: "/careers", note: "Used by every job opening." },
  support: { label: "Help centre", group: "Help centre" },
  "support/category": { label: "Topic pages", group: "Help centre", path: "/support", note: "Used by every topic." },
  "support/article": { label: "Article pages", group: "Help centre", path: "/support", note: "Used by every article." },
  blog: { label: "Blog", group: "Blog" },
  "blog/article": { label: "Article pages", group: "Blog", path: "/blog", note: "Used by every blog article." },
  "legal/prohibited-items": { label: "Prohibited items", group: "Legal" },
  "legal/document": { label: "Legal pages", group: "Legal", path: "/legal/terms", note: "Used by every legal page." },
};

const KINDS = words as Record<string, TextKind>;
const SKIP = new Set([
  "slug",
  "id",
  "href",
  "icon",
  "category",
  "keywords",
  "updatedAt",
  "meta",
  "example",
  "related",
  "name",
  "scope",
]);
const isPhoto = (t: string) => /^\/images\/.+\.(jpe?g|png|webp|avif)$/.test(t);
const readable = (t: string) =>
  /[A-Za-z]{2}/.test(t) && !t.includes("[PLACEHOLDER") && !/^[a-z0-9@._:/#?=&+-]+$/.test(t);

/** Room to rewrite, without room to break the page: headings and buttons stay short. */
export function maxFor(kind: TextKind, text: string): number {
  const n = text.length;
  if (kind === "button" || kind === "label") return Math.max(48, Math.ceil(n * 1.5));
  if (kind === "heading" || kind === "question") return Math.max(110, Math.ceil(n * 1.5));
  if (kind === "alt" || kind === "image") return 300;
  return Math.max(600, n * 2);
}

const item = (text: string, kind: TextKind): TextItem => ({ text, kind, max: maxFor(kind, text) });

function collect(value: unknown, kind: TextKind | undefined, out: TextItem[]) {
  if (typeof value === "string") {
    const photo = isPhoto(value);
    if (!kind || (photo ? kind !== "image" : kind === "image" || !readable(value))) return;
    if (!out.some((i) => i.text === value)) out.push(item(value, kind));
  } else if (Array.isArray(value)) for (const v of value) collect(v, kind, out);
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (SKIP.has(k)) continue;
      if (k === "where" && typeof v === "string") out.push({ ...item(v, "label"), max: 14 });
      else collect(v, KINDS[k] ?? (typeof v === "string" ? undefined : kind), out);
    }
}
const itemsIn = (value: unknown, kind?: TextKind) => {
  const out: TextItem[] = [];
  collect(value, kind, out);
  return out;
};
const section = (id: string, title: string, value: unknown, kind?: TextKind): TextSection => ({
  id,
  title,
  items: itemsIn(value, kind),
});
const filled = (sections: TextSection[]) => sections.filter((s) => s.items.length > 0);

type Scanned = { id: string; title: string; items: { text: string; kind: string }[] };
const fromScan = (sections: Scanned[]): TextSection[] =>
  sections.map((s) => ({ ...s, items: s.items.map((i) => item(i.text, i.kind as TextKind)) }));

type Prose = { id: string; heading: string; body: unknown }[];
const prose = (sections: Prose) =>
  sections.map((s) => section(s.id, s.heading, [{ heading: s.heading }, { body: s.body }]));

const SERVICE_PARTS: [id: string, title: string, pick: (s: (typeof SERVICES)[keyof typeof SERVICES]) => unknown][] = [
  ["hero", "Top of the page", (s) => s.hero],
  ["overview", "Overview", (s) => s.overview],
  ["who-for", "Who it's for", (s) => s.audiences],
  ["features", "What you get", (s) => s.features],
  ["how-it-works", "How it works", (s) => [{ stepsTitle: s.stepsTitle }, s.steps]],
  ["transit", "Transit times", (s) => s.network],
  ["pricing", "Pricing", (s) => ({ basis: s.pricing.basis, pendingFees: s.pricing.pendingFees })],
  ["packaging", "Do's and don'ts", (s) => s.packaging],
  ["restrictions", "Restrictions", (s) => ({ restrictions: s.restrictions })],
  ["faq", "Questions", (s) => s.faqs],
  ["service-cta", "Closing call to action", (s) => s.cta],
];

const SHARED_NAMES: Record<string, string> = {
  "long-form": "Articles: list of contents",
  "faq-section": "Question lists",
  steps: "Numbered steps",
  "checklist-columns": "Checklists",
  "article-list": "Article cards",
  "contact-options": "Ways to reach us",
  options: "Ways to reach us: each one",
  "apply-intro": "Applications: before you start",
  "coverage-board": "Connections list on the map",
  "track-search": "Tracking search",
  "newsletter-form": "Newsletter form",
  "quick-quote": "Quote box: tabs",
  "quote-form": "Quote box: the form",
  "fragile-toggle": "Quote box: fragile goods",
  "quote-results": "Quote box: the prices",
  "notify-me": "Quote box: route not open yet",
  "track-form": "Quote box: tracking",
};

const HOME_SEO = {
  title: `${brand.name}: delivery in Nigeria and abroad`,
  description: scanned.pages.find((p) => p.key === "home")?.seo.description ?? "Global logistics by road, air and sea.",
};

function build(): TextPage[] {
  const pages: TextPage[] = [];
  const template = scanned.pages.find((p) => p.key === "services/service")!;
  for (const p of scanned.pages) {
    if (p.key === "services/service") continue;
    const meta = LABELS[p.key] ?? { label: p.key, group: "Company" as const };
    const seo = p.seo as { title?: string; description?: string };
    const own = !meta.path;
    pages.push({
      key: p.key,
      label: meta.label,
      group: meta.group,
      path: meta.path ?? pagePath(p.key),
      note: meta.note,
      seo: !own
        ? null
        : p.key === "home"
          ? HOME_SEO
          : {
              title: seo.title ?? meta.label,
              description: seo.description ?? "",
            },
      sections: fromScan(p.sections),
    });
  }
  for (const s of Object.values(SERVICES)) {
    const layout = new Map(fromScan(template.sections).map((x) => [x.id, x]));
    const parts = SERVICE_PARTS.map(([id, title, pick]) => {
      const words = section(id, title, pick(s));
      const around = layout.get(id)?.items ?? [];
      layout.delete(id);
      return { ...words, items: [...around, ...words.items.filter((i) => !around.some((a) => a.text === i.text))] };
    });
    pages.push({
      key: `services/${s.slug}`,
      label: s.name,
      group: "Services",
      path: `/services/${s.slug}`,
      seo: s.meta,
      sections: filled([...parts, ...layout.values()]),
    });
  }
  for (const c of HELP_CATEGORIES)
    pages.push({
      key: `support/${c.slug}`,
      label: `Topic: ${c.name}`,
      group: "Help centre",
      path: `/support/${c.slug}`,
      seo: { title: `${c.name} help`, description: `${c.description} Guides and answers from the JMS help centre.` },
      sections: filled([section("hero", "Topic", { title: c.name, description: c.description })]),
    });
  for (const a of HELP_ARTICLES)
    pages.push({
      key: `support/${a.category}/${a.slug}`,
      label: a.title,
      group: "Help centre",
      path: `/support/${a.category}/${a.slug}`,
      seo: { title: a.title, description: a.excerpt },
      sections: filled([
        section("hero", "Title and introduction", { title: a.title, text: a.excerpt }),
        ...prose(a.sections),
      ]),
    });
  for (const [slug, a] of Object.entries(BLOG_ARTICLES))
    pages.push({
      key: `blog/${slug}`,
      label: slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()),
      group: "Blog",
      path: `/blog/${slug}`,
      note: "The title, cover and summary are under Lists, Blog posts.",
      seo: null,
      sections: filled([
        section("intro", "Introduction", { intro: a.intro, takeaways: a.takeaways }),
        ...prose(a.sections),
        section("tools", "Helpful links", a.tools),
      ]),
    });
  for (const d of Object.values(LEGAL_DOCS)) {
    const listed = pages.find((p) => p.key === `legal/${d.slug}`);
    const sections = filled([
      section("hero", "Title and summary", {
        title: d.title,
        description: d.description,
        summary: d.summary,
        image: d.image,
      }),
      ...prose(d.sections),
    ]);
    if (listed) {
      listed.seo = { title: d.title, description: d.description };
      listed.sections = [...sections, ...listed.sections];
    } else
      pages.push({
        key: `legal/${d.slug}`,
        label: d.name,
        group: "Legal",
        path: `/legal/${d.slug}`,
        note: "Have a lawyer read any change before you publish it.",
        seo: { title: d.title, description: d.description },
        sections,
      });
  }
  // Each text once: a page the menu and the footer both name is changed in the menu.
  const seen = new Set<string>();
  const once = (all: TextSection[]) =>
    filled(all.map((s) => ({ ...s, items: s.items.filter((i) => !seen.has(i.text) && seen.add(i.text)) })));
  const named = (list: { label: string; description: string }[]) =>
    list.map((m) => ({ label: m.label, description: m.description }));
  pages.push({
    key: SHARED_PAGE,
    label: "Menus, footer and shared parts",
    group: "Everywhere",
    path: null,
    note: "Used on many pages. A change here shows on all of them.",
    seo: null,
    sections: [
      ...once([
        { id: "menus", title: "Menus", items: navTexts().map((t) => item(t.text, t.kind)) },
        ...fromScan(scanned.shared.map((s) => ({ ...s, title: SHARED_NAMES[s.id] ?? s.title }))),
        section(
          "service-lines",
          "Services in one line",
          Object.values(SERVICES).map((s) => ({ summary: s.summary })),
        ),
        section("delivery-options", "Delivery options", named(Object.values(TIER_META))),
        section(
          "tracking-steps",
          "Tracking steps, as the public pages explain them",
          named(Object.values(STATUS_META)),
        ),
        section("not-confirmed", "Shown where a fact is not confirmed yet", STAND_IN_TEXTS, "text"),
      ]),
    ],
  });
  // In the order of LABELS; services, articles and legal pages follow in their own order.
  const names = Object.keys(LABELS);
  const place = (p: TextPage) => (names.indexOf(p.key) + 1 || names.length + 1) - (p.key === "services" ? 100 : 0);
  return pages.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || place(a) - place(b));
}

let pages: TextPage[] | undefined;
export const textPages = (): TextPage[] => (pages ??= build());
export const textPage = (key: string): TextPage | undefined => textPages().find((p) => p.key === key);
export const countTexts = (p: TextPage) => p.sections.reduce((n, s) => n + s.items.length, 0);
