import { afterEach, describe, expect, it, vi } from "vitest";

const { getPreferences } = vi.hoisted(() => ({ getPreferences: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/notifications/preferences", () => ({ getNotificationPreferencesForUser: getPreferences }));

import { getEmailTemplateOrThrow } from "@/emails/registry";
import type { EmailProps } from "@/emails/types";
import { normalizeNotificationPreferences } from "./preferences";
import { notify, type NotificationAdapters } from "./notify";
import type { NotificationEvent } from "./templates";

afterEach(() => vi.clearAllMocks());

describe("notify preference fan-out", () => {
  it("loads the recipient's portal preferences and skips disabled optional channels", async () => {
    const event: NotificationEvent = {
      type: "exception.delivery_attempted",
      recipient: { userId: "user-1", portal: "app", phone: "+2348000000000", email: "person@example.test" },
      data: {
        trackingId: "JMS-NG-GH-000125",
        origin: "Calabar",
        destination: "Accra",
        service: "Air Express",
        reason: "The recipient was not available.",
      },
    };
    const preferences = normalizeNotificationPreferences({
      deliveryExceptions: { inApp: false, push: false, sms: false, email: false },
    });
    getPreferences.mockResolvedValue(preferences);
    const send = vi.fn(async () => undefined);
    const adapters: NotificationAdapters = { inApp: send, push: send, sms: send, email: send };

    const result = await notify(event, { adapters });

    expect(getPreferences).toHaveBeenCalledWith("user-1", "app");
    expect(send).not.toHaveBeenCalled();
    for (const channel of ["inApp", "push", "sms", "email"] as const) {
      expect(result.channels[channel]).toEqual({ status: "skipped", reason: "disabled-in-preferences" });
    }
  });

  it("keeps mandatory payment receipts on even when a stored document tries to disable them", async () => {
    const event: NotificationEvent = {
      type: "payment.receipt",
      recipient: { userId: "user-2", portal: "app", phone: "+2348000000000", email: "person@example.test" },
      data: { reference: "PAY-125", amount: "NGN 11,300", currency: "NGN" },
    };
    getPreferences.mockResolvedValue({ paymentReceipts: { inApp: false, push: false, sms: false, email: false } });
    const adapters: NotificationAdapters = {
      inApp: vi.fn(async () => undefined),
      push: vi.fn(async () => undefined),
      sms: vi.fn(async () => undefined),
      email: vi.fn(async ({ templateId, props }) => {
        expect(templateId).toBe("payment-receipt");
        expect(() => getEmailTemplateOrThrow(templateId).schema.parse(props)).not.toThrow();
      }),
    };

    const result = await notify(event, { adapters });

    expect(result.channels.inApp.status).toBe("sent");
    expect(result.channels.push.status).toBe("sent");
    expect(result.channels.email.status).toBe("sent");
    expect(result.channels.sms.status).toBe("sent");
    expect(adapters.inApp).toHaveBeenCalledTimes(1);
    expect(adapters.push).toHaveBeenCalledTimes(1);
    expect(adapters.email).toHaveBeenCalledTimes(1);
    expect(adapters.sms).toHaveBeenCalledTimes(1);
  });

  it("validates email props for holds and the remaining portal alert event templates", async () => {
    const events: NotificationEvent[] = [
      {
        type: "exception.on_hold",
        recipient: { userId: "user-4", portal: "app", email: "person@example.test" },
        data: {
          trackingId: "JMS-NG-GH-000125",
          origin: "Calabar",
          destination: "Accra",
          service: "Air Express",
          reason: "Customs is reviewing the shipment.",
          nextStep: "Upload the requested document.",
        },
      },
      {
        type: "exception.customs_hold",
        recipient: { userId: "user-4", portal: "app", email: "person@example.test" },
        data: {
          trackingId: "JMS-NG-GH-000125",
          origin: "Calabar",
          destination: "Accra",
          service: "Air Express",
          reason: "Customs needs an invoice.",
          nextStep: "Upload the invoice in your JMS account.",
        },
      },
      {
        type: "rider.new_job",
        recipient: { userId: "user-4", portal: "rider", email: "person@example.test" },
        data: {
          jobId: "JOB-125",
          pickupCity: "Calabar",
          destinationCity: "Uyo",
          commission: "NGN 1,500",
        },
      },
      {
        type: "partner.contract_available",
        recipient: { userId: "user-4", portal: "partner", email: "person@example.test" },
        data: { contractId: "CTR-000125", route: "Calabar to Accra" },
      },
      {
        type: "admin.new_exception",
        recipient: { userId: "user-4", portal: "admin", email: "person@example.test" },
        data: { exceptionId: "EXC-125", trackingId: "JMS-NG-GH-000125" },
      },
      {
        type: "admin.new_application",
        recipient: { userId: "user-4", portal: "admin", email: "person@example.test" },
        data: { applicationId: "APP-125", role: "rider", applicantName: "Amina Yusuf" },
      },
      {
        type: "admin.sla_breach",
        recipient: { userId: "user-4", portal: "admin", email: "person@example.test" },
        data: { trackingId: "JMS-NG-GH-000125", minutesOverdue: 25 },
      },
      {
        type: "legal.notice",
        recipient: { userId: "user-4", portal: "app", email: "person@example.test" },
        data: { noticeId: "NOTICE-125", title: "Updated privacy terms" },
      },
    ];
    const preferences = normalizeNotificationPreferences({
      riderJobs: { email: true },
    });

    for (const event of events) {
      const email = vi.fn(async ({ templateId, props }: { templateId: string; props: EmailProps }) => {
        getEmailTemplateOrThrow(templateId).schema.parse(props);
      });
      const result = await notify(event, { preferences, adapters: { email } });
      expect(result.channels.email.status, event.type).toBe("sent");
    }
  });

  it("fails closed for optional events if recipient preferences could not be read", async () => {
    const event: NotificationEvent = {
      type: "support.ticket_reply",
      recipient: { userId: "user-3", portal: "app", email: "person@example.test" },
      data: { ticketId: "SUP-125", replyText: "A support reply." },
    };
    getPreferences.mockResolvedValue(null);
    const send = vi.fn(async () => undefined);

    const result = await notify(event, { adapters: { inApp: send, push: send, email: send } });

    expect(send).not.toHaveBeenCalled();
    expect(result.channels.inApp.reason).toBe("preferences-unavailable");
    expect(result.channels.push.reason).toBe("preferences-unavailable");
    expect(result.channels.email.reason).toBe("preferences-unavailable");
  });
});
