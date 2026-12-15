import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ENV_VARS, servicesStatus } from "./env-registry";

const root = path.resolve(__dirname, "../../..");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs)$/.test(name) && !/\.test\./.test(name)) out.push(p);
  }
  return out;
}

const PLATFORM = new Set(["NODE_ENV", "NEXT_RUNTIME", "VERCEL_ENV", "VERCEL_GIT_COMMIT_SHA", "NEXT_PUBLIC_VERCEL_ENV", "NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA", "CI", "PORT"]);

describe("environment variable registry", () => {
  it(".env.example lists exactly the registered variables", () => {
    const example = readFileSync(path.join(root, ".env.example"), "utf8");
    const keys = [...example.matchAll(/^([A-Z0-9_]+)=/gm)].map((m) => m[1]).sort();
    expect(keys).toEqual(ENV_VARS.map((e) => e.key).sort());
  });

  it("registers every variable the app reads", () => {
    const used = new Set<string>();
    for (const file of [...walk(path.join(root, "src")), path.join(root, "next.config.ts")]) {
      for (const m of readFileSync(file, "utf8").matchAll(/process\.env\.([A-Z0-9_]+)/g)) used.add(m[1]);
    }
    const known = new Set(ENV_VARS.map((e) => e.key));
    const unknown = [...used].filter((k) => !known.has(k) && !PLATFORM.has(k) && !k.startsWith("E2E_") && k !== "JMS_API_KEY");
    expect(unknown).toEqual([]);
  });

  it("never marks a browser variable as a secret", () => {
    expect(ENV_VARS.filter((e) => e.public && e.secret)).toEqual([]);
    // Mapbox public tokens (pk.…) are designed for browsers and locked to our domains.
    const publicByDesign = new Set(["NEXT_PUBLIC_MAPBOX_TOKEN"]);
    for (const e of ENV_VARS.filter((x) => x.public && !publicByDesign.has(x.key)))
      expect(e.key).not.toMatch(/SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|TOKEN$/);
  });

  it("reports missing launch keys per service without exposing values", () => {
    const status = servicesStatus({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" });
    const supabase = status.find((s) => s.service === "Supabase")!;
    expect(supabase.ready).toBe(false);
    expect(supabase.missing).toEqual(["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SMS_HOOK_SECRET"]);
    expect(JSON.stringify(status)).not.toContain("anon");
    expect(status.find((s) => s.service === "Social")).toMatchObject({ need: "optional", ready: true, enabled: false });
  });

  it("treats blank values as missing", () => {
    const paystack = servicesStatus({ PAYSTACK_SECRET_KEY: "  " }).find((s) => s.service === "Paystack")!;
    expect(paystack.missing).toContain("PAYSTACK_SECRET_KEY");
  });
});
