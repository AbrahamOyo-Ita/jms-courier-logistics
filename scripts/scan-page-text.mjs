#!/usr/bin/env node
/**
 * Lists the wording of every public page, section by section and in page order, into
 * src/content/page-text.json. The content editor (/admin/cms/pages) shows this list; the site
 * itself never reads it. Run after changing wording or adding a page:
 *   pnpm content:scan
 *
 * It follows each page from its component down through the server components and content it
 * uses. Client components are read for `t("…")` only (components/marketing/words.tsx); those
 * texts also go to src/content/browser-words.json, which the site does read. Articles, legal documents and service pages keep their
 * wording as data, which the editor reads directly (src/lib/cms/page-catalog.ts).
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ts = createRequire(import.meta.url)("typescript");
const root = fileURLToPath(new URL("..", import.meta.url));
const src = join(root, "src");
const pagesDir = join(src, "app/(marketing)");

/** Props and keys that hold words people read, and what to call them in the editor. */
const WORDS = JSON.parse(readFileSync(join(fileURLToPath(new URL("..", import.meta.url)), "src/lib/cms/words.json"), "utf8"));
const SECTIONS = new Set(["Section", "BlockSection", "SplitFeature", "FeatureGrid", "Steps", "TableSection", "FaqSection",
  "CtaBand", "ChecklistColumns", "AudiencePanels", "FeatureBoard", "StepPath", "PageHero", "section", "LegalPage"]);
/** These keep their wording as data; the editor lists it from there. */
const DATA = /src\/content\/(help|legal|blog|geo|seed)\/|src\/content\/services\/(index|air-express|road-freight|sea-cargo|local-delivery|nationwide-delivery|buy-and-ship|ecommerce-fulfilment)\.ts$/;
const FOLLOW = /src\/(content|components\/marketing|app\/\(marketing\)|lib\/marketing)\/|src\/components\/applications\/apply-intro\.tsx$/;
/** Keys whose sentences nobody reads on the page. */
const NOT_WORDS = new Set(["className", "href", "example", "sizes", "aria", "id", "query", "pattern"]);
/** Taglines. Contact details in the same file are edited under Contact details. */
const BRAND = /src\/lib\/config\/brand\.ts$/;
/** Used by this many pages or more: edited once, under "Shared". */
const SHARED_FROM = 4;

const find = (base) => [base, `${base}.tsx`, `${base}.ts`, join(base, "index.ts"), join(base, "index.tsx")]
  .find((p) => existsSync(p) && statSync(p).isFile());
const resolve = (from, spec) =>
  spec.startsWith("@/") ? find(join(src, spec.slice(2))) : spec.startsWith(".") ? find(join(dirname(from), spec)) : undefined;

const files = new Map();
function load(file) {
  if (files.has(file)) return files.get(file);
  const text = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const info = { file, client: /^\s*["']use client["']/.test(text), decls: new Map(), imports: new Map(), again: [], main: null };
  files.set(file, info);
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s) && s.importClause && !s.importClause.isTypeOnly) {
      const target = resolve(file, s.moduleSpecifier.text);
      if (!target) continue;
      if (s.importClause.name) info.imports.set(s.importClause.name.text, { file: target, name: "default" });
      const named = s.importClause.namedBindings;
      if (named && ts.isNamedImports(named))
        for (const e of named.elements) if (!e.isTypeOnly) info.imports.set(e.name.text, { file: target, name: (e.propertyName ?? e.name).text });
    } else if (ts.isFunctionDeclaration(s) && s.name) info.decls.set(s.name.text, s);
    else if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name)) info.decls.set(d.name.text, d);
    if (ts.isExportDeclaration(s) && s.moduleSpecifier) { const t = resolve(file, s.moduleSpecifier.text); if (t) info.again.push(t); }
    if (ts.isExportAssignment(s) && ts.isCallExpression(s.expression)) info.main = s.expression.arguments[1]?.getText();
  }
  return info;
}
function locate(file, name) {
  const info = load(file);
  if (info.decls.has(name)) return { info, node: info.decls.get(name) };
  if (info.imports.has(name)) { const i = info.imports.get(name); return locate(i.file, i.name); }
  for (const t of info.again) { const hit = locate(t, name); if (hit) return hit; }
  return null;
}

const ENTITIES = { apos: "'", quot: '"', amp: "&", lt: "<", gt: ">", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", mdash: "—", ndash: "–", times: "×", copy: "©", rarr: "→" };
/** The text React receives for a piece of JSX text. */
function cook(raw) {
  const lines = raw.split(/\r?\n/);
  return lines
    .map((l, i) => l.replace(/\t/g, " ").replace(i === 0 ? /$^/ : /^ +/, "").replace(i === lines.length - 1 ? /$^/ : / +$/, ""))
    .filter((l) => l !== "").join(" ")
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
}
const unwrap = (n) => (ts.isAsExpression(n) || ts.isSatisfiesExpression(n) ? unwrap(n.expression) : n);
const isPhoto = (t) => /^\/images\/.+\.(jpe?g|png|webp|avif)$/.test(t);
const readable = (t) => /[A-Za-z]{2}/.test(t) && !/^M\d[\d.\sA-Za-z-]*$/.test(t) && !t.includes("[PLACEHOLDER") && !/^[a-z0-9@._:/#?=&+-]+$/.test(t);
const sentence = (t) => /^[A-Z“"'].*\s/.test(t) && readable(t);

/** Every text an interactive part looks up in the browser. */
const inBrowser = new Set();

/** The constant behind `INSURANCE.intro` or `brand.contact.email`, if it is written out in the code. */
function constant(node, info) {
  const path = [];
  let base = node;
  for (; ts.isPropertyAccessExpression(base); base = base.expression) path.unshift(base.name.text);
  const hit = ts.isIdentifier(base) && (info.decls.has(base.text) || info.imports.has(base.text)) && locate(info.file, base.text);
  let value = hit && ts.isVariableDeclaration(hit.node) && hit.node.initializer && unwrap(hit.node.initializer);
  if (!value || !ts.isObjectLiteralExpression(value) || !(FOLLOW.test(hit.info.file) || BRAND.test(hit.info.file)) || DATA.test(hit.info.file)) return null;
  for (const name of path) {
    const prop = ts.isObjectLiteralExpression(value) && value.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === name);
    // `INSURANCE.cards.map(…)`: everything in the list.
    if (!prop) return { info: hit.info, value: ts.isArrayLiteralExpression(value) ? value : null, path: path.slice(0, path.indexOf(name)) };
    value = unwrap(prop.initializer);
  }
  return { info: hit.info, value, path };
}

function scan(pageFile, start, base) {
  const items = [];
  const seen = new Set();
  let section = { id: "page", title: "" };

  function emit(text, kind, owner) {
    const photo = isPhoto(text);
    if (photo ? kind !== "image" : kind === "image" || !readable(text)) return;
    if (!section.title && (kind === "heading" || kind === "label")) section.title = text;
    items.push({ section, text, kind, owner });
  }
  const attr = (el, name) => {
    const a = el.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
    return a?.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : undefined;
  };

  function enter(info, name, on) {
    const hit = locate(info.file, name);
    if (!hit || !FOLLOW.test(hit.info.file) || DATA.test(hit.info.file)) return;
    const id = `${hit.info.file}#${name}`;
    if (seen.has(id)) return;
    seen.add(id);
    const owner = /components\/(marketing|applications)|lib\/marketing/.test(hit.info.file) ? { file: relative(root, hit.info.file), name } : on.owner;
    const node = ts.isVariableDeclaration(hit.node) ? hit.node.initializer : hit.node.body;
    if (node) visit(node, hit.info, { kind: on.kind, loose: true, owner, client: on.client });
  }

  /** `kind` is set while inside a prop or key that holds words; `loose` accepts only whole sentences. */
  function visit(node, info, on) {
    if (ts.isTypeNode(node) || ts.isImportDeclaration(node)) return;
    if (info.client || on.client) return visitClient(node, info, { ...on, client: true });
    if (ts.isJsxText(node)) {
      const text = cook(node.text);
      if (text.trim()) emit(text, on.tag ?? "text", on.owner);
      return;
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (on.kind || (on.loose && sentence(node.text))) emit(node.text, on.kind ?? "text", on.owner);
      return;
    }
    if (ts.isTemplateExpression(node)) {
      // Only when every value in it is a fixed one, such as the tagline.
      let text = node.head.text;
      for (const s of node.templateSpans) {
        const hit = ts.isPropertyAccessExpression(s.expression) && constant(s.expression, info);
        if (!hit?.value || !ts.isStringLiteralLike(hit.value)) return;
        text += hit.value.text + s.literal.text;
      }
      if (on.kind || (on.loose && sentence(text))) emit(text, on.kind ?? "text", on.owner);
      return;
    }
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node;
      const tag = open.tagName.getText();
      const before = section;
      if (SECTIONS.has(tag)) {
        const id = tag === "PageHero" ? "hero" : (attr(open, "id") ?? attr(open, "labelledBy") ?? attr(open, "aria-labelledby"))?.replace(/-heading$/, "");
        if (id) section = items.find((i) => i.section.id === id)?.section ?? { id, title: tag === "PageHero" ? "Top of the page" : (attr(open, "label") ?? attr(open, "title") ?? "") };
      }
      for (const p of open.attributes.properties) {
        if (!ts.isJsxAttribute(p) || !p.initializer) { if (ts.isJsxSpreadAttribute(p)) visit(p.expression, info, { owner: on.owner }); continue; }
        const name = p.name.getText();
        // `name` and `value` are form plumbing on plain elements, and words on our own components.
        const kind = /^[a-z]/.test(tag) && !["alt", "src", "title"].includes(name) ? undefined : name === "crumbs" ? null : WORDS[name];
        if (kind !== null) visit(p.initializer, info, { kind, owner: on.owner, actions: /^actions?$/.test(name) });
      }
      if (/^[A-Z]/.test(tag)) enter(info, tag.split(".")[0], { owner: on.owner });
      if (ts.isJsxElement(node)) {
        const as = /^h[1-6]$/i.test(tag) ? "heading" : /^(a|Link|Button|button)$/.test(tag) ? "button" : tag === "li" ? "list" : /^(dt|th|small)$/.test(tag) ? "label" : on.tag === "button" || on.tag === "heading" ? on.tag : "text";
        for (const c of node.children) visit(c, info, { tag: as, owner: on.owner });
      }
      section = before;
      return;
    }
    if (ts.isJsxExpression(node)) { if (node.expression) visit(node.expression, info, node.parent && ts.isJsxAttribute(node.parent) ? on : { ...on, loose: true, kind: ts.isStringLiteralLike(node.expression) ? on.tag : undefined }); return; }
    if (ts.isPropertyAssignment(node)) {
      const key = node.name.getText().replace(/["']/g, "");
      const kind = key === "name" ? undefined : key === "label" && on.actions ? "button" : WORDS[key];
      // In a list keyed by something else (`sales: "Business accounts and…"`), whole sentences count.
      visit(node.initializer, info, { kind, loose: on.loose && !kind && !NOT_WORDS.has(key), owner: on.owner, actions: on.actions });
      return;
    }
    if (ts.isConditionalExpression(node)) {
      visit(node.condition, info, { owner: on.owner });
      visit(node.whenTrue, info, on);
      visit(node.whenFalse, info, on);
      return;
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      const picks = [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(op);
      visit(node.left, info, picks && op !== ts.SyntaxKind.AmpersandAmpersandToken ? on : { owner: on.owner });
      visit(node.right, info, picks ? on : { owner: on.owner });
      return;
    }
    if (ts.isCallExpression(node)) {
      // `t("…")` and `fill(t("…{name}…"), { name })`: wording the page asks for by hand (server/content/page-text.tsx).
      const called = node.expression.getText();
      if (called === "t" || called === "fill") {
        if (node.arguments[0]) visit(node.arguments[0], info, { ...on, kind: on.kind ?? on.tag ?? "text" });
        return;
      }
      const list = ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "map";
      visit(node.expression, info, { ...on, loose: list || on.loose });
      for (const a of node.arguments) visit(a, info, { owner: on.owner });
      return;
    }
    if (ts.isPropertyAccessExpression(node)) {
      // `INSURANCE.intro`, `brand.lines.reach`: only that part of the content is on the page.
      const hit = constant(node, info);
      if (hit) {
        if (hit.value) visit(hit.value, hit.info, { ...on, kind: on.kind ?? on.tag ?? WORDS[hit.path.at(-1)] });
        return;
      }
      visit(node.expression, info, on);
      return;
    }
    if (ts.isIdentifier(node)) { if (info.decls.has(node.text) || info.imports.has(node.text)) enter(info, node.text, on); return; }
    ts.forEachChild(node, (c) => visit(c, info, { ...on, loose: on.loose && !ts.isArrowFunction(node) && !ts.isBlock(node) }));
  }

  /** Every list of words in src/content that this client component imports. */
  function lists(info, on) {
    for (const [name, from] of info.imports) {
      if (!/src\/(content|lib\/contact)\//.test(from.file) || !/^[A-Z_]+$/.test(name) || seen.has(`${from.file}#${name}`)) continue;
      const before = items.length;
      seen.add(`${from.file}#${name}`);
      const hit = locate(from.file, from.name);
      if (hit && ts.isVariableDeclaration(hit.node) && hit.node.initializer) visit(hit.node.initializer, hit.info, { owner: on.owner });
      for (const i of items.slice(before)) if (i.kind !== "image") inBrowser.add(i.text);
    }
  }

  /** Inside a client component: `t("…")`, and the components it shows. */
  function visitClient(node, info, on) {
    if (ts.isTypeNode(node)) return;
    if (ts.isCallExpression(node) && node.expression.getText() === "t") {
      const [arg] = node.arguments;
      // `t(s.title)`: the words are in the list the component goes through.
      if (arg && ts.isPropertyAccessExpression(arg)) lists(info, on);
      const texts = !arg ? [] : ts.isConditionalExpression(arg) ? [arg.whenTrue, arg.whenFalse] : [arg];
      for (const a of texts) if (ts.isStringLiteralLike(a)) { inBrowser.add(a.text); emit(a.text, on.tag ?? "text", on.owner); }
      return;
    }
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const open = ts.isJsxElement(node) ? node.openingElement : node;
      const tag = open.tagName.getText();
      if (/^[A-Z]/.test(tag)) enter(info, tag.split(".")[0], { owner: on.owner, client: true });
      for (const p of open.attributes.properties) if (ts.isJsxAttribute(p) && p.initializer) visitClient(p.initializer, info, { ...on, tag: WORDS[p.name.getText()] ?? "label" });
      if (ts.isJsxElement(node)) {
        const as = /^h[1-6]$/i.test(tag) ? "heading" : /^(a|Link|Button|button)$/.test(tag) ? "button" : /^(label|legend|th|dt)$/.test(tag) ? "label" : on.tag === "button" ? "button" : "text";
        for (const c of node.children) visitClient(c, info, { ...on, tag: as });
      }
      return;
    }
    ts.forEachChild(node, (c) => visitClient(c, info, on));
  }

  const info = load(pageFile);
  const node = info.decls.get(start);
  visit(ts.isVariableDeclaration(node) ? node.initializer : (node.body ?? node), info, { owner: base });
  return items;
}

/** Title and description passed to pageSeo or seoText, when they are plain text. */
function seoOf(file) {
  let found = {};
  const visit = (n) => {
    if (ts.isCallExpression(n) && /^(pageSeo|seoText)$/.test(n.expression.getText()) && n.arguments[1] && ts.isObjectLiteralExpression(n.arguments[1]))
      for (const p of n.arguments[1].properties)
        if (ts.isPropertyAssignment(p) && ["title", "description"].includes(p.name.getText()) && ts.isStringLiteralLike(p.initializer)) found[p.name.getText()] = p.initializer.text;
    ts.forEachChild(n, visit);
  };
  visit(ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return found;
}

const TEMPLATES = { "track/[trackingId]": "track/result", "network/offices/[slug]": "network/office", "careers/[slug]": "careers/role", "blog/[slug]": "blog/article",
  "support/[category]": "support/category", "support/[category]/[slug]": "support/article", "legal/[slug]": "legal/document", "services/[slug]": "services/service" };
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name === "page.tsx" ? [join(d, e.name)] : []));

const pages = walk(pagesDir).map((file) => {
  const dir = relative(pagesDir, dirname(file));
  return { key: dir === "" ? "home" : (TEMPLATES[dir] ?? dir), file, items: scan(file, load(file).main, null) };
});
const L = "components/marketing/layout";
const header = [["site-header", "SiteHeader"], ["mega-menu", "DesktopNav"], ["mobile-menu", "MobileMenu"], ["search-palette", "SearchPalette"]]
  .flatMap(([file, name]) => scan(join(src, L, `${file}.tsx`), name, { file: "header", name: "Header" }));
const site = scan(join(src, "components/marketing/layout/site-footer.tsx"), "SiteFooter", { file: "footer", name: "SiteFooter" });

const uses = new Map();
for (const p of pages) for (const o of new Set(p.items.filter((i) => i.owner).map((i) => `${i.owner.file}#${i.owner.name}`))) uses.set(o, (uses.get(o) ?? 0) + 1);
const shared = new Map();
for (const p of pages)
  p.items = p.items.filter((i) => {
    const id = i.owner && `${i.owner.file}#${i.owner.name}`;
    if (!id || uses.get(id) < SHARED_FROM) return true;
    shared.set(id, [...(shared.get(id) ?? []), i]);
    return false;
  });

const spaced = (s) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
/** What the editor calls a section: its first heading, or its id when that is only half a sentence. */
const name = (s) => (s.id === "page" ? "Other wording" : !s.title || /[,:]\s*$/.test(s.title) || s.title.trim().length < 3 ? spaced(s.id) : s.title.trim().replace(/\.$/, ""));
function sections(items) {
  const out = new Map();
  for (const i of items) {
    const s = out.get(i.section.id) ?? { id: i.section.id, title: name(i.section), items: [] };
    if (!s.items.some((x) => x.text === i.text)) s.items.push({ text: i.text, kind: i.kind });
    out.set(i.section.id, s);
  }
  const all = [...out.values()].filter((s) => s.items.length);
  // Wording outside any section goes last, where it does not interrupt the page.
  return [...all.filter((s) => s.id !== "page"), ...all.filter((s) => s.id === "page")];
}
const out = {
  pages: pages.map((p) => ({ key: p.key, seo: seoOf(p.file), sections: sections(p.items) })).sort((a, b) => a.key.localeCompare(b.key)),
  shared: [
    { id: "header", title: "Top bar, phone menu and search", items: sections(header).flatMap((s) => s.items) },
    { id: "footer", title: "Footer", items: sections(site).flatMap((s) => s.items) },
    ...[...shared].map(([id, items]) => ({ id: id.split("#")[1].replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase(), title: spaced(id.split("#")[1]), items: sections(items.map((i) => ({ ...i, section: { id: "x", title: "" } }))).flatMap((s) => s.items) })),
  ],
};
const targets = [
  [join(src, "content/page-text.json"), JSON.stringify(out, null, 1) + "\n"],
  [join(src, "content/browser-words.json"), JSON.stringify([...inBrowser].sort(), null, 2) + "\n"],
];
if (process.argv.includes("--check")) {
  if (targets.some(([file, json]) => !existsSync(file) || readFileSync(file, "utf8") !== json)) {
    console.error("The list of the site's wording is out of date. Run: pnpm content:scan");
    process.exit(1);
  }
  process.exit(0);
}
for (const [file, json] of targets) writeFileSync(file, json);
const n = out.pages.reduce((t, p) => t + p.sections.reduce((a, s) => a + s.items.length, 0), 0);
console.log(`${out.pages.length} pages, ${n} texts, ${out.shared.reduce((t, s) => t + s.items.length, 0)} shared → src/content/page-text.json`);
