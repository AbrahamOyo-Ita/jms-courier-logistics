import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buildOpenApiDocument } from "./openapi";
import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";

/**
 * Keeps the OpenAPI spec and the /api/v1 route handlers in sync: every documented
 * operation has a handler exporting its method, and every handler is documented.
 */
const root = path.join(process.cwd(), "src/app/api/v1");
const toDir = (p: string) => path.join(root, p.replace(/\{(\w+)\}/g, "[$1]"), "route.ts");

describe("OpenAPI ↔ /api/v1 handlers", () => {
  const doc = buildOpenApiDocument({ countries: COUNTRIES, cities: CITIES, routes: ROUTES });
  it("has a handler for every documented operation", () => {
    for (const [p, item] of Object.entries(doc.paths)) {
      const file = toDir(p);
      expect(existsSync(file), file).toBe(true);
      const src = readFileSync(file, "utf8");
      for (const method of Object.keys(item)) expect(src, `${method.toUpperCase()} ${p}`).toMatch(new RegExp(`export const ${method.toUpperCase()}\\b`));
    }
  });
  it("documents every handler method", () => {
    const documented = new Set(
      Object.entries(doc.paths).flatMap(([p, item]) => Object.keys(item).map((m) => `${m.toUpperCase()} ${toDir(p)}`)),
    );
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
          d.isDirectory() ? walk(path.join(dir, d.name)) : d.name === "route.ts" ? [path.join(dir, d.name)] : [],
        );
    for (const file of walk(root)) {
      if (file.includes("openapi.json")) continue;
      for (const m of readFileSync(file, "utf8").matchAll(/export const (GET|POST|DELETE|PUT|PATCH)\b/g))
        expect(documented.has(`${m[1]} ${file}`), `${m[1]} ${file}`).toBe(true);
    }
  });
});
