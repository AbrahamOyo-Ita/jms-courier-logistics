import { describe, expect, it } from "vitest";

import { DEFAULT_NOTIFICATION_PREFS, businessSignupSchema, personalSignupSchema } from "@/lib/auth/schemas";
import {
  businessSignupMetadata,
  businessStepErrors,
  confirmFixedDestination,
  cooldownRemaining,
  crossedLockout,
  formatCountdown,
  mergeNotificationPrefs,
  onboardingFinishPath,
  parseEmailOtpType,
  personalSignupMetadata,
  setNotificationPref,
  stepForErrors,
} from "./flows";

const STRONG = "Harbour-Lantern-42!";

const personal = {
  fullName: "Ada Okafor",
  email: "Ada@Example.com",
  phone: "+2348031234567",
  password: STRONG,
  countryCode: "NG",
  city: "Lagos",
  acceptTerms: true,
};

const business = {
  ...personal,
  businessName: "Okafor Stores Ltd",
  businessType: "limited_company",
  registrationNumber: "rc 123456",
  businessAddress: "12 Marina Road, Lagos Island",
};

describe("signup metadata", () => {
  it("maps a personal signup to the keys the database trigger reads", () => {
    const d = personalSignupSchema.parse(personal);
    expect(personalSignupMetadata(d)).toEqual({
      full_name: "Ada Okafor",
      phone: "+2348031234567",
      country_code: "NG",
      city: "Lagos",
      terms_accepted: true,
      account_type: "personal",
    });
  });
  it("maps a business signup, uppercasing the registration number", () => {
    const d = businessSignupSchema.parse(business);
    expect(businessSignupMetadata(d)).toMatchObject({
      account_type: "business",
      business_name: "Okafor Stores Ltd",
      business_type: "limited_company",
      registration_number: "RC 123456",
      business_address: "12 Marina Road, Lagos Island",
      full_name: "Ada Okafor",
      terms_accepted: true,
    });
  });
  it("sends null when there is no registration number", () => {
    const d = businessSignupSchema.parse({ ...business, registrationNumber: "" });
    expect(businessSignupMetadata(d).registration_number).toBeNull();
  });
  it("never puts the password in metadata", () => {
    const d = businessSignupSchema.parse(business);
    expect(JSON.stringify(businessSignupMetadata(d))).not.toContain(STRONG);
    expect(JSON.stringify(personalSignupMetadata(personalSignupSchema.parse(personal)))).not.toContain(STRONG);
  });
});

describe("email link types", () => {
  it("accepts only known types", () => {
    expect(parseEmailOtpType("signup")).toBe("signup");
    expect(parseEmailOtpType("recovery")).toBe("recovery");
    expect(parseEmailOtpType("sms")).toBeNull();
    expect(parseEmailOtpType(null)).toBeNull();
  });
  it("routes recovery and invites to the password page", () => {
    expect(confirmFixedDestination("recovery")).toBe("/reset-password");
    expect(confirmFixedDestination("invite")).toBe("/reset-password?invite=1");
    expect(confirmFixedDestination("signup")).toBeNull();
    expect(confirmFixedDestination("email_change")).toBeNull();
  });
});

describe("lockout", () => {
  it("fires exactly once, on the failure that reaches the limit", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => crossedLockout(n, 5))).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });
});

describe("cooldowns", () => {
  it("counts down from the send time", () => {
    expect(cooldownRemaining(null, 1000)).toBe(0);
    expect(cooldownRemaining(0, 0)).toBe(60);
    expect(cooldownRemaining(0, 59_001)).toBe(1);
    expect(cooldownRemaining(0, 60_000)).toBe(0);
    expect(cooldownRemaining(0, 10_000, 30)).toBe(20);
  });
  it("formats m:ss", () => {
    expect(formatCountdown(60)).toBe("1:00");
    expect(formatCountdown(9)).toBe("0:09");
    expect(formatCountdown(-3)).toBe("0:00");
  });
});

describe("business form steps", () => {
  it("reports only owner-step errors on step 1", () => {
    const errs = businessStepErrors(0, { fullName: "", email: "bad", phone: "", password: "" });
    expect(Object.keys(errs).sort()).toEqual(["email", "fullName", "password", "phone"]);
    expect(errs).not.toHaveProperty("businessName");
  });
  it("checks password strength on step 1 even while step 2 is empty", () => {
    const errs = businessStepErrors(0, { ...personal, password: "password123" });
    expect(errs.password).toBeTruthy();
    expect(Object.keys(errs)).toEqual(["password"]);
  });
  it("refuses a password built from the person's name or email", () => {
    const errs = businessStepErrors(0, { ...personal, password: "AdaOkafor2026!!" });
    expect(errs.password).toBeTruthy();
  });
  it("passes step 1 with valid owner details", () => {
    expect(businessStepErrors(0, { ...personal, businessName: "" })).toEqual({});
  });
  it("reports business-step errors on step 2", () => {
    const errs = businessStepErrors(1, { ...personal, businessName: "", businessAddress: "", acceptTerms: false });
    expect(Object.keys(errs).sort()).toEqual(["acceptTerms", "businessAddress", "businessName", "businessType"]);
  });
  it("passes step 2 with a complete form", () => {
    expect(businessStepErrors(1, business)).toEqual({});
  });
  it("finds the step for server errors", () => {
    expect(stepForErrors({ email: ["x"] })).toBe(0);
    expect(stepForErrors({ businessName: ["x"] })).toBe(1);
    expect(stepForErrors({ businessName: ["x"], password: ["y"] })).toBe(0);
  });
});

describe("notification preferences", () => {
  it("falls back to defaults for empty or junk storage", () => {
    expect(mergeNotificationPrefs({})).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(mergeNotificationPrefs(null)).toEqual(DEFAULT_NOTIFICATION_PREFS);
    expect(mergeNotificationPrefs("x")).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });
  it("keeps stored booleans and ignores bad values", () => {
    const p = mergeNotificationPrefs({ promotions: { email: true, sms: "yes" } });
    expect(p.promotions.email).toBe(true);
    expect(p.promotions.sms).toBe(false);
  });
  it("forces in-app on", () => {
    expect(mergeNotificationPrefs({ shipment_updates: { in_app: false } }).shipment_updates.in_app).toBe(true);
    const off = setNotificationPref(DEFAULT_NOTIFICATION_PREFS, "payments", "in_app", false);
    expect(off.payments.in_app).toBe(true);
  });
  it("sets one switch without mutating the input", () => {
    const before = structuredClone(DEFAULT_NOTIFICATION_PREFS);
    const after = setNotificationPref(DEFAULT_NOTIFICATION_PREFS, "promotions", "sms", true);
    expect(after.promotions.sms).toBe(true);
    expect(DEFAULT_NOTIFICATION_PREFS).toEqual(before);
  });
  it("does not mutate the shared defaults when merging", () => {
    const merged = mergeNotificationPrefs({ promotions: { sms: true } });
    expect(merged.promotions.sms).toBe(true);
    expect(DEFAULT_NOTIFICATION_PREFS.promotions.sms).toBe(false);
  });
});

describe("onboarding finish", () => {
  it("sends unverified businesses to KYB upload", () => {
    expect(onboardingFinishPath("/biz", "draft")).toBe("/biz/verification");
    expect(onboardingFinishPath("/biz", undefined)).toBe("/biz/verification");
    expect(onboardingFinishPath("/biz", "approved")).toBe("/biz");
  });
  it("leaves other destinations alone", () => {
    expect(onboardingFinishPath("/app", undefined)).toBe("/app");
    expect(onboardingFinishPath("/ship", "draft")).toBe("/ship");
  });
});
