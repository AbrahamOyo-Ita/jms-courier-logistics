import { describe, expect, it } from "vitest";

import { authEventLabel } from "./auth-events";

describe("authEventLabel", () => {
  it("labels known events", () => {
    expect(authEventLabel("sign_in")).toEqual({ label: "Signed in", tone: "success" });
    expect(authEventLabel("mfa_removed").tone).toBe("danger");
    expect(authEventLabel("sign_in_failed").tone).toBe("warning");
  });
  it("never breaks on unknown events", () => {
    expect(authEventLabel("something_new")).toEqual({ label: "Account activity", tone: "neutral" });
  });
});
