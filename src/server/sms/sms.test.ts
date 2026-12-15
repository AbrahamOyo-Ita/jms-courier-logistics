// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { otpMessage, providerOrder, sendSms, type SmsProvider } from "./providers";
import { signStandardWebhook, verifyStandardWebhook } from "./standard-webhooks";

const SECRET = `v1,whsec_${Buffer.from("super-secret-key-for-tests").toString("base64")}`;

describe("standard webhooks", () => {
  const now = 1_800_000_000;
  const body = JSON.stringify({ user: { phone: "2348030000000" }, sms: { otp: "123456" } });
  const sig = signStandardWebhook(SECRET, "msg_1", String(now), body);

  it("accepts a valid signature", () => {
    expect(
      verifyStandardWebhook({
        secret: SECRET,
        id: "msg_1",
        timestamp: String(now),
        signature: sig,
        body,
        nowSeconds: now,
      }),
    ).toBe(true);
  });
  it("accepts when one of several signatures matches", () => {
    expect(
      verifyStandardWebhook({
        secret: SECRET,
        id: "msg_1",
        timestamp: String(now),
        signature: `v1,AAAA ${sig}`,
        body,
        nowSeconds: now,
      }),
    ).toBe(true);
  });
  it.each([
    ["tampered body", { body: body.replace("123456", "000000") }],
    ["wrong id", { id: "msg_2" }],
    ["stale timestamp", { nowSeconds: now + 3600 }],
    ["missing signature", { signature: null }],
    ["wrong secret", { secret: `v1,whsec_${Buffer.from("other").toString("base64")}` }],
  ])("rejects %s", (_, override) => {
    expect(
      verifyStandardWebhook({
        secret: SECRET,
        id: "msg_1",
        timestamp: String(now),
        signature: sig,
        body,
        nowSeconds: now,
        ...override,
      }),
    ).toBe(false);
  });
});

const fake = (name: string, ok: boolean, configured = true) => {
  const sent: string[] = [];
  const p: SmsProvider & { sent: string[] } = {
    name,
    sent,
    configured: () => configured,
    send: async (to) => {
      sent.push(to);
      return ok ? { ok: true, provider: name } : { ok: false, provider: name, error: "boom" };
    },
  };
  return p;
};

describe("SMS routing", () => {
  it("uses Termii first for Nigerian numbers and Twilio first elsewhere", () => {
    const t = fake("termii", true);
    const w = fake("twilio", true);
    expect(providerOrder("+2348030000000", [t, w]).map((p) => p.name)).toEqual(["termii", "twilio"]);
    expect(providerOrder("+233240000000", [t, w]).map((p) => p.name)).toEqual(["twilio", "termii"]);
  });
  it("falls back when the first provider fails", async () => {
    const t = fake("termii", false);
    const w = fake("twilio", true);
    const r = await sendSms("+2348030000000", "hi", [t, w]);
    expect(r).toMatchObject({ ok: true, provider: "twilio" });
    expect(t.sent).toHaveLength(1);
  });
  it("skips unconfigured providers and reports when none exist", async () => {
    const r = await sendSms("+2348030000000", "hi", [fake("termii", true, false), fake("twilio", true, false)]);
    expect(r).toMatchObject({ ok: false, provider: "none" });
  });
  it("OTP message warns not to share the code", () => {
    expect(otpMessage("123456")).toMatch(/123456.*Never share/);
  });
});
