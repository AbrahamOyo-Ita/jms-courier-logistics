import { describe, expect, it } from "vitest";

import { passwordStrength } from "./password";

describe("passwordStrength", () => {
  it.each(["password", "Password123", "qwerty123", "lagos123", "Nigeria123!"])("rejects common password %s", (pw) => {
    expect(passwordStrength(pw).acceptable).toBe(false);
  });
  it("rejects short passwords", () => {
    expect(passwordStrength("Ab1!xY").acceptable).toBe(false);
    expect(passwordStrength("Ab1!xY").feedback[0]).toMatch(/at least 10/);
  });
  it("rejects passwords built from the user's own details", () => {
    const r = passwordStrength("Adaeze#2026!x", ["adaeze.obi@example.com", "Adaeze Obi"]);
    expect(r.acceptable).toBe(false);
    expect(r.feedback.join(" ")).toMatch(/name, email/);
  });
  it("penalises runs and repeats", () => {
    expect(passwordStrength("Abcd1234!!!x").acceptable).toBe(false);
  });
  it("accepts a varied 12+ character password", () => {
    const r = passwordStrength("Tr4vel-Kano#Mango");
    expect(r.acceptable).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(3);
  });
  it("accepts a long lowercase passphrase", () => {
    expect(passwordStrength("purple elephant drives slowly").acceptable).toBe(true);
  });
  it("never exceeds the 0–4 range and labels match", () => {
    for (const pw of ["", "a", "x".repeat(200), "Zz9!Zz9!Zz9!Zz9!Zz9!Zz9!"]) {
      const r = passwordStrength(pw);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(4);
    }
    expect(passwordStrength("x".repeat(200)).acceptable).toBe(false);
  });
});
