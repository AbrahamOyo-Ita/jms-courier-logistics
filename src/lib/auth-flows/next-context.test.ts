import { describe, expect, it } from "vitest";

import {
  afterEmailConfirmPath,
  callbackUrl,
  confirmUrl,
  loginErrorMessage,
  maskEmail,
  maskPhone,
  nextContext,
  withNext,
} from "./next-context";

describe("nextContext", () => {
  it("explains a booking redirect", () => {
    expect(nextContext("/ship")?.title).toBe("Sign in to finish booking");
    expect(nextContext("/ship?quote=abc")?.title).toBe("Sign in to finish booking");
    expect(nextContext("/app/ship/new")?.title).toBe("Sign in to finish booking");
  });
  it("is null without a next or for unsafe next values", () => {
    expect(nextContext(null)).toBeNull();
    expect(nextContext("https://evil.example/ship")).toBeNull();
    expect(nextContext("//evil.example")).toBeNull();
  });
  it("does not treat lookalike paths as booking", () => {
    expect(nextContext("/shipping-guide")?.title).toBe("Sign in to continue");
  });
  it("has copy for partner applications and admin", () => {
    expect(nextContext("/partners/apply/rider")?.title).toMatch(/application/);
    expect(nextContext("/admin/staff")?.title).toMatch(/staff/i);
  });
});

describe("withNext", () => {
  it("keeps a safe next and drops an unsafe one", () => {
    expect(withNext("/signup", "/ship")).toBe("/signup?next=%2Fship");
    expect(withNext("/signup", "https://evil.example")).toBe("/signup");
    expect(withNext("/signup", null)).toBe("/signup");
  });
  it("adds extra params", () => {
    expect(withNext("/verify-email", "/ship", { email: "a@b.co" })).toBe("/verify-email?email=a%40b.co&next=%2Fship");
  });
});

describe("afterEmailConfirmPath", () => {
  it("sends personal signups to phone verification", () => {
    expect(afterEmailConfirmPath("personal")).toBe("/verify-phone");
    expect(afterEmailConfirmPath("personal", "/ship")).toBe("/verify-phone?next=%2Fship");
  });
  it("sends business signups on to KYB after the phone", () => {
    expect(afterEmailConfirmPath("business")).toBe("/verify-phone?next=%2Fbiz%2Fverification");
  });
  it("ignores unsafe next", () => {
    expect(afterEmailConfirmPath("personal", "//evil.example")).toBe("/verify-phone");
  });
});

describe("confirm and callback URLs", () => {
  it("builds /auth/confirm with an encoded next", () => {
    expect(confirmUrl("https://www.jmslogistics.com/", "/verify-phone?next=/biz/verification")).toBe(
      "https://www.jmslogistics.com/auth/confirm?next=%2Fverify-phone%3Fnext%3D%2Fbiz%2Fverification",
    );
  });
  it("never puts an off-site next into the confirm URL", () => {
    expect(confirmUrl("https://x.test", "https://evil.example")).toBe("https://x.test/auth/confirm?next=%2F");
  });
  it("builds /auth/callback", () => {
    expect(callbackUrl("https://x.test", "/ship")).toBe("https://x.test/auth/callback?next=%2Fship");
    expect(callbackUrl("https://x.test", undefined)).toBe("https://x.test/auth/callback");
  });
});

describe("masking", () => {
  it("masks emails", () => {
    expect(maskEmail("adaokafor@gmail.com")).toBe("ad••••@gmail.com");
    expect(maskEmail("a@x.co")).toBe("a•@x.co");
    expect(maskEmail("not-an-email")).toBe("not-an-email");
  });
  it("masks phones", () => {
    expect(maskPhone("+2348031234567")).toBe("+234 ••• ••• 4567");
    expect(maskPhone("+12")).toBe("+12");
  });
});

describe("loginErrorMessage", () => {
  it("maps known codes and ignores others", () => {
    expect(loginErrorMessage("link_expired")).toMatch(/expired/);
    expect(loginErrorMessage("oauth_failed")).toMatch(/Google/);
    expect(loginErrorMessage("<script>")).toBeNull();
    expect(loginErrorMessage(undefined)).toBeNull();
  });
});
