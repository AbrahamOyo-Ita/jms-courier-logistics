import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";

/** next/image rejects (400) any quality not listed in images.qualities. */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
  });
}

describe("next/image quality values", () => {
  it("only uses qualities allowed in next.config", () => {
    const allowed = new Set(nextConfig.images?.qualities ?? []);
    const used = files(join(__dirname, "..")).flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/quality=\{(\d+)\}/g)].map((m) => ({ f, q: Number(m[1]) })),
    );
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((u) => !allowed.has(u.q))).toEqual([]);
  });
});
