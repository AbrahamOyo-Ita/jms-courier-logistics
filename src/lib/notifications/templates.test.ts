import { describe, expect, it } from "vitest";

import { buildPushCopy, buildSmsCopy, type NotificationEvent } from "./templates";

const shipmentEvent = {
  type: "shipment.booked",
  recipient: { userId: "user-1", portal: "app" },
  data: {
    trackingId: "JMS-NG-GH-000125",
    origin: "Calabar",
    destination: "Accra",
    service: "Air Express",
  },
} satisfies NotificationEvent;

describe("typed SMS and push templates", () => {
  it("uses the JMS SMS sender ID and stays within one 160-character limit", () => {
    const copy = buildSmsCopy({
      type: "security.otp",
      recipient: { phone: "+2348000000000" },
      data: { code: "482193", expiresInMinutes: 10 },
    });
    expect(copy?.senderId).toBe("JMS");
    expect(copy?.text.startsWith("JMS:")).toBe(true);
    expect(copy?.text.length).toBeLessThanOrEqual(160);

    const receipt = buildSmsCopy({
      type: "payment.receipt",
      recipient: { phone: "+2348000000000" },
      data: { reference: "PAY-125", amount: "NGN 11,300", currency: "NGN" },
    });
    expect(receipt?.text).toContain("NGN 11,300 received");
    expect(receipt?.text).not.toContain("NGN 11,300 NGN");
    expect(receipt?.text.length).toBeLessThanOrEqual(160);
  });

  it("keeps push titles, bodies, and shipment deep links within their contracts", () => {
    const copy = buildPushCopy(shipmentEvent);
    expect(copy).not.toBeNull();
    expect(copy!.title.length).toBeLessThanOrEqual(40);
    expect(copy!.body.length).toBeLessThanOrEqual(110);
    expect(copy!.deepLink).toBe("/app/shipments/JMS-NG-GH-000125");
  });

  it("adds a security deep link for new sign-ins and never exposes delivery OTP on a lock screen", () => {
    const signIn: NotificationEvent = {
      type: "security.new_sign_in",
      recipient: { userId: "user-1", portal: "app" },
      data: { device: "Android phone", location: "Calabar, Nigeria" },
    };
    expect(buildPushCopy(signIn)?.deepLink).toBe("/app/account/security");

    const outForDelivery: NotificationEvent = {
      type: "tracking.out_for_delivery",
      recipient: { userId: "user-1", portal: "app" },
      data: {
        trackingId: "JMS-NG-GH-000125",
        origin: "Calabar",
        destination: "Accra",
        service: "Air Express",
        deliveryOtp: "482193",
      },
    };
    expect(buildPushCopy(outForDelivery)?.body).not.toContain("482193");
  });

  it("truncates unusually long push copy and protects the 110-character limit", () => {
    const longEvent: NotificationEvent = {
      ...shipmentEvent,
      data: { ...shipmentEvent.data, trackingId: "JMS-" + "X".repeat(240) },
    };
    expect(buildPushCopy(longEvent)?.body.length).toBeLessThanOrEqual(110);
  });

  it("rejects an overlong SMS instead of splitting it silently", () => {
    const longEvent: NotificationEvent = {
      ...shipmentEvent,
      data: { ...shipmentEvent.data, trackingId: "JMS-" + "X".repeat(220) },
    };
    expect(() => buildSmsCopy(longEvent)).toThrow(/maximum is 160/);
  });
});
