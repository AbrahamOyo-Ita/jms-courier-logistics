import "server-only";

import * as React from "react";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";

import { applyEdits, editText, hasEdits, type Edits } from "@/lib/cms/edit-tree";
import { HELP_NAMES, SEO_DESCRIPTION, SEO_TITLE, SHARED_PAGE, textTag } from "@/lib/cms/page-keys";
import { DEFAULT_CONTACT } from "@/lib/cms/settings";
import { Words } from "@/components/marketing/words";
import inBrowser from "@/content/browser-words.json";
import { STAND_IN_TEXTS } from "@/lib/content/public-text";
import { helpNames } from "@/lib/help/names";
import { navTexts } from "@/lib/marketing/site-map";
import { pageMetadata } from "@/lib/seo/page-metadata";
import { publicDb } from "./public-db";
import { getContact } from "./settings";

/**
 * Edited wording for public pages (/admin/cms/pages). `withText` wraps a page, `pageSeo` its
 * title and description. Reads are cached per page and dropped when that page is saved, so a
 * visitor never waits for them.
 */

type Row = { original: string; value: string };

const load = (page: string) =>
  unstable_cache(
    async (): Promise<Row[]> => {
      const db = publicDb();
      if (!db) return [];
      const texts = db.from("page_texts").select("page,original,value");
      const { data, error } = await (page === HELP_NAMES ? texts.like("page", "support/%") : texts.eq("page", page));
      // Thrown, so a page that was already built keeps its wording while the database is away.
      if (error) throw new Error(error.message);
      const rows = data as (Row & { page: string })[];
      // Only what names a topic or an article: the rest of an article concerns its own page.
      const names = page === HELP_NAMES ? helpNames() : null;
      return rows
        .filter((r) => !names || names.get(r.page)?.includes(r.original))
        .map(({ original, value }) => ({ original, value }));
    },
    ["page-text", page],
    { tags: [textTag(page)], revalidate: 300 },
  )();

const rowsFor = React.cache(async (page: string): Promise<Row[]> => {
  try {
    return await load(page);
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "page_text_unreachable", page, err: String(err) }));
    return [];
  }
});

const digits = (phone: string) => phone.replace(/[^\d+]/g, "");

/** Pages built from one template (articles, legal documents) read the template's edits, then their own. */
type PageKey = string | readonly string[];

/** Later pages win: the shared wording, the names of help articles, the template, then the page itself. */
const editsFor = React.cache(async (pages: string): Promise<Edits> => {
  const [contact, ...rows] = await Promise.all([
    getContact(),
    ...[SHARED_PAGE, HELP_NAMES, ...pages.split(" ")].map(rowsFor),
  ]);
  const exact = new Map<string, string>();
  for (const r of rows.flat()) if (r.original !== r.value) exact.set(r.original, r.value);
  const parts: [string, string][] = [];
  if (contact.phone !== DEFAULT_CONTACT.phone)
    parts.push([DEFAULT_CONTACT.phone, contact.phone], [digits(DEFAULT_CONTACT.phone), digits(contact.phone)]);
  if (contact.email !== DEFAULT_CONTACT.email) parts.push([DEFAULT_CONTACT.email, contact.email]);
  return { exact, parts };
});

/** React's cache compares arguments by identity, so a list of pages travels as one string. */
const asKey = (page: PageKey) => (typeof page === "string" ? page : page.join(" "));

/** Edited wording for something that is not a page of its own, such as the footer. */
export async function editedTree<T extends React.ReactNode>(page: string, tree: T): Promise<T> {
  return applyEdits(tree, await editsFor(page));
}

/** For wording a component takes apart before it shows it (word by word, for example). */
export async function pageText(page: string): Promise<(text: string) => string> {
  const { exact } = await editsFor(page);
  return (text) => exact.get(text) ?? text;
}

/** Words that interactive parts look up in the browser (components/marketing/words.tsx). */
const BROWSER = new Set<string>([...inBrowser, ...STAND_IN_TEXTS, ...navTexts().map((n) => n.text)]);

/** The changed ones among them, to hand to <Words>. */
export async function browserWords(page: PageKey): Promise<Record<string, string>> {
  const { exact } = await editsFor(asKey(page));
  return Object.fromEntries([...exact].filter(([original]) => BROWSER.has(original)));
}

type Page<P> = (props: P) => Promise<React.ReactElement> | React.ReactElement;

/** Wraps a page so staff can change its wording. `page` is its key in lib/cms/page-keys.ts. */
export function withText<P>(page: string | ((props: P) => Promise<PageKey> | PageKey), render: Page<P>) {
  return async function EditablePage(props: P): Promise<React.ReactElement> {
    const key = typeof page === "string" ? page : await page(props);
    const [tree, edits] = await Promise.all([render(props), editsFor(asKey(key))]);
    if (!hasEdits(edits)) return tree;
    const words = await browserWords(key);
    const edited = applyEdits(tree, edits);
    return Object.keys(words).length ? <Words words={words}>{edited}</Words> : edited;
  };
}

/** A page's title and description for Google, with any edits. A changed heading carries over by itself. */
export async function seoText(page: string, seo: { title: string; description: string }) {
  const [own, edits] = await Promise.all([rowsFor(page), editsFor(page)]);
  const edit = (key: string) => own.find((r) => r.original === key)?.value;
  return {
    title: edit(SEO_TITLE) || editText(seo.title, edits),
    description: edit(SEO_DESCRIPTION) || editText(seo.description, edits),
  };
}

export async function pageSeo(page: string, seo: Parameters<typeof pageMetadata>[0]): Promise<Metadata> {
  return pageMetadata({ ...seo, ...(await seoText(page, seo)) });
}
