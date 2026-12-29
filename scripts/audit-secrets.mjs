#!/usr/bin/env node
/**
 * Secrets audit (Phase 9): fails if any file git tracks, or is about to track, contains
 * something that looks like a real credential. Runs in CI and before release:
 *   pnpm audit:secrets
 * Test fixtures use obviously fake values (x.test, example.com, "test-secret") and pass.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";

const PATTERNS = [
  ["Paystack secret key", /\bsk_(live|test)_[0-9a-zA-Z]{20,}/],
  ["Flutterwave secret key", /\bFLWSECK(_TEST)?-[0-9a-zA-Z]{20,}/],
  ["Stripe key", /\b(sk|rk)_live_[0-9a-zA-Z]{20,}/],
  ["Resend API key", /\bre_[0-9a-zA-Z]{8,}_[0-9a-zA-Z]{16,}/],
  ["Supabase/JWT token", /\beyJhbGciOi[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{40,}\.[0-9A-Za-z_-]{20,}/],
  ["Supabase secret key", /\bsb_secret_[0-9A-Za-z_-]{20,}/],
  ["Webhook signing secret", /\bwhsec_[0-9A-Za-z+/=]{24,}/],
  ["Sentry auth token", /\bsntrys_[0-9A-Za-z_=-]{40,}/],
  ["Twilio auth token", /TWILIO_AUTH_TOKEN\s*=\s*[0-9a-f]{32}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Private key block", /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["Assigned secret in env file", /^(?!#)[A-Z0-9_]*(SECRET|PRIVATE_KEY|SERVICE_ROLE_KEY|API_KEY|AUTH_TOKEN|PASSWORD)[A-Z0-9_]*=\S+/m],
];

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean)
  .filter((f) => !/\.(png|jpe?g|webp|avif|gif|ico|pdf|woff2?|ttf|mp4|zip)$/i.test(f) && f !== "pnpm-lock.yaml");

const findings = [];
for (const file of files) {
  let text;
  try {
    if (statSync(file).size > 2_000_000) continue;
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  for (const [name, re] of PATTERNS) {
    // The env-assignment rule only applies to env-style files.
    if (name === "Assigned secret in env file" && !/(^|\/)\.env|\.env\./.test(file)) continue;
    const m = re.exec(text);
    if (m) findings.push(`${file}: ${name} (${m[0].slice(0, 12)}…)`);
  }
}

if (findings.length) {
  console.error("Possible secrets found. Remove them and rotate the keys:\n" + findings.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
console.log(`Secrets audit: ${files.length} files checked, nothing found.`);
