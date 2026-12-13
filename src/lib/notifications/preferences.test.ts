import { describe, expect, it } from "vitest";

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_GROUP_DEFINITIONS,
  REQUIRED_NOTIFICATION_GROUPS,
  normalizeNotificationPreferences,
  validateNotificationPreferences,
} from "./preferences";

const allOff = Object.fromEntries(
  NOTIFICATION_GROUP_DEFINITIONS.map(({ id }) => [
    id,
    {
      inApp: false,
      push: false,
      sms: false,
      email: false,
    },
  ]),
) as Record<string, Record<string, boolean>>;

describe("notification preferences", () => {
  it("keeps security, OTP, receipts, and legal notices enabled", () => {
    const normalized = validateNotificationPreferences(allOff);
    expect([...REQUIRED_NOTIFICATION_GROUPS].sort()).toEqual([
      "accountSecurity",
      "legalNotices",
      "oneTimeCodes",
      "paymentReceipts",
    ]);
    for (const group of REQUIRED_NOTIFICATION_GROUPS) {
      expect(normalized[group]).toEqual({ inApp: true, push: true, sms: true, email: true });
    }
  });

  it("preserves optional channel choices and fills missing values from defaults", () => {
    const normalized = normalizeNotificationPreferences({
      shipmentUpdates: { push: false },
      marketingNews: { email: true },
    });
    expect(normalized.shipmentUpdates).toEqual({ inApp: true, push: false, sms: true, email: true });
    expect(normalized.marketingNews).toEqual({ inApp: true, push: false, sms: false, email: true });
  });

  it("returns independent copies and ignores malformed preference documents", () => {
    const first = normalizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
    first.shipmentUpdates.email = false;
    expect(DEFAULT_NOTIFICATION_PREFERENCES.shipmentUpdates.email).toBe(true);

    const malformed = normalizeNotificationPreferences({ shipmentUpdates: { email: "sometimes" } });
    expect(malformed.shipmentUpdates).toEqual(DEFAULT_NOTIFICATION_PREFERENCES.shipmentUpdates);
  });
});
