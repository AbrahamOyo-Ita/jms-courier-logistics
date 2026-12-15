// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { MemoryLimitStore, check, consume, secondsLeft, setLimitStore, tooManyMessage } from "./rate-limit";

afterEach(() => setLimitStore(null));

describe("rate limits", () => {
  it("allows up to max hits per window, then blocks with a retry time", async () => {
    let now = 1_000_000_000_000; // a fixed instant
    setLimitStore(new MemoryLimitStore(() => now));
    const rule = { max: 3, windowSeconds: 60 };
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consume("k", rule, now));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    expect(results[3]!.retryAfterSeconds).toBe(secondsLeft(now, 60));
    now += 60_000;
    expect((await consume("k", rule, now)).ok).toBe(true);
  });

  it("check() peeks without counting (lockout)", async () => {
    setLimitStore(new MemoryLimitStore(() => 0));
    const rule = { max: 2, windowSeconds: 900 };
    expect((await check("fail", rule, 0)).ok).toBe(true);
    await consume("fail", rule, 0);
    await consume("fail", rule, 0);
    const locked = await check("fail", rule, 0);
    expect(locked.ok).toBe(false);
    expect(locked.retryAfterSeconds).toBe(900);
  });

  it("explains the wait in minutes", () => {
    expect(tooManyMessage(30)).toMatch(/1 minute and/);
    expect(tooManyMessage(600)).toMatch(/10 minutes/);
  });
});
