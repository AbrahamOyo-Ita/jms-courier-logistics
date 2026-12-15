import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, securityHeaders } from "./headers";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `) || d === name);

describe("security headers", () => {
  it("pins connections to the configured Supabase project, including realtime", () => {
    const csp = contentSecurityPolicy({ supabaseUrl: "https://abcd.supabase.co" });
    expect(directive(csp, "connect-src")).toContain("https://abcd.supabase.co");
    expect(directive(csp, "connect-src")).toContain("wss://abcd.supabase.co");
    expect(csp).not.toContain("*.supabase.co");
  });

  it("falls back to any Supabase project when the URL is not set yet", () => {
    expect(contentSecurityPolicy({})).toContain("https://*.supabase.co");
  });

  it("allows PostHog's ingest and assets hosts only", () => {
    const csp = contentSecurityPolicy({ posthogHost: "https://us.i.posthog.com" });
    expect(directive(csp, "connect-src")).toContain("https://us.i.posthog.com");
    expect(directive(csp, "script-src")).toContain("https://us-assets.i.posthog.com");
  });

  it("blocks framing, plugins and off-site form posts", () => {
    const csp = contentSecurityPolicy({});
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "form-action")).toBe("form-action 'self'");
  });

  it("upgrades insecure requests only on an https site", () => {
    expect(contentSecurityPolicy({ siteUrl: "https://www.jmslogistics.com" })).toContain("upgrade-insecure-requests");
    expect(contentSecurityPolicy({ siteUrl: "http://localhost:3000" })).not.toContain("upgrade-insecure-requests");
  });

  it("only allows eval in development", () => {
    expect(contentSecurityPolicy({})).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy({ dev: true })).toContain("unsafe-eval");
  });

  it("sends HSTS and the other hardening headers", () => {
    const keys = securityHeaders({}).map((h) => h.key);
    expect(keys).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "Strict-Transport-Security", "X-Frame-Options", "Permissions-Policy"]),
    );
  });
});
