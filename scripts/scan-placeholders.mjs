#!/usr/bin/env node
/**
 * Lists every `[PLACEHOLDER…]` token in the public site's source and content, with the
 * files it appears in, into src/content/placeholder-registry.json. The admin guide
 * (/admin/placeholders) reads it. Run after adding or removing placeholders:
 *   pnpm placeholders:scan
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const roots = ["src/app/(marketing)", "src/components/marketing", "src/content", "src/config"];
const skip = /placeholder-registry\.json$|\.test\.tsx?$/;
const TOKEN = /\[PLACEHOLDER[^\]\n]*\]/g;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx?|json|mdx?)$/.test(name) && !skip.test(p)) out.push(p);
  }
  return out;
}

/** Best guess at the public page a file feeds, for the guide's "where" column. */
function pageFor(file) {
  const m = /src\/app\/\(marketing\)\/(.*)\/page\.tsx$/.exec(file);
  if (m) return "/" + m[1].replace(/\[(\w+)\]/g, ":$1");
  if (/src\/app\/\(marketing\)\/page\.tsx$/.test(file)) return "/";
  const c = /src\/content\/(services|legal|help|blog)\/([\w-]+)\.ts$/.exec(file);
  if (c) return { services: "/services/", legal: "/legal/", help: "/support", blog: "/blog/" }[c[1]] + (c[1] === "help" ? "" : c[2] === "pages" || c[2] === "index" || c[2] === "shared" || c[2] === "types" ? "" : c[2]);
  if (/seed\//.test(file)) return "CMS";
  return null;
}

const tokens = new Map();
for (const r of roots) {
  let files = [];
  try { files = walk(join(root, r)); } catch { continue; }
  for (const f of files) {
    const rel = relative(root, f);
    const text = readFileSync(f, "utf8");
    for (const [token] of text.matchAll(TOKEN)) {
      // Skip the bare tag and fragments of template code ("{label}", regex sources).
      if (token === "[PLACEHOLDER]" || token.length > 160 || /[{}^\\…]/.test(token)) continue;
      const entry = tokens.get(token) ?? { token, files: new Set(), pages: new Set() };
      entry.files.add(rel);
      const page = pageFor(rel);
      if (page) entry.pages.add(page);
      tokens.set(token, entry);
    }
  }
}

const list = [...tokens.values()]
  .map((t) => ({ token: t.token, label: t.token.replace(/^\[PLACEHOLDER:?\s*/, "").replace(/\]$/, "") || "Unnamed", files: [...t.files].sort(), pages: [...t.pages].sort() }))
  .sort((a, b) => a.label.localeCompare(b.label));
const out = join(root, "src/content/placeholder-registry.json");
writeFileSync(out, JSON.stringify(list, null, 2) + "\n");
console.log(`${list.length} placeholder tokens → ${relative(root, out)}`);
