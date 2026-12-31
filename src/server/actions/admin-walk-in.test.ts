import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as CounterModule from "@/server/payments/counter";

const m = vi.hoisted(() => ({
  staff: vi.fn(),
  scope: vi.fn(),
  price: vi.fn(),
  lock: vi.fn(),
  methods: vi.fn(),
  compliance: vi.fn(),
  rpc: vi.fn(),
  labels: vi.fn(),
  audit: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/security/server/staff-guard", () => ({ requireStaffActor: m.staff }));
vi.mock("@/server/admin/operations", () => ({ getAdminScope: m.scope }));
vi.mock("@/server/merchant/booking", () => ({ priceBookings: m.price, lockQuotes: m.lock }));
vi.mock("@/server/compliance/booking", () => ({ bookingCompliance: m.compliance }));
vi.mock("@/server/content/qr", () => ({ qrSvg: (text: string) => `<svg>${text}</svg>` }));
vi.mock("@/server/db", () => ({ adminDb: () => ({ rpc: m.rpc }) }));
vi.mock("@/server/documents/labels", () => ({ loadShipmentLabels: m.labels }));
vi.mock("@/server/security/audit", () => ({ recordAudit: m.audit }));
vi.mock("@/server/payments/counter", async (original) => ({
  ...(await original<typeof CounterModule>()),
  getCounterMethods: m.methods,
}));
vi.mock("@/server/network/repository", () => ({
  getNetwork: async () => ({
    cities: [
      { id: "calabar", name: "Calabar", countryCode: "NG" },
      { id: "lagos", name: "Lagos", countryCode: "NG" },
    ],
  }),
}));

import { bookWalkIn, priceWalkIn } from "./admin-walk-in";

const form = {
  from: {
    name: "Ada Obi",
    phone: "0803 123 4567",
    email: "ada@example.com",
    address: "1 Market Road",
    cityId: "calabar",
  },
  to: { name: "T. Bello", phone: "0803 765 4321", email: "", address: "2 Main Street", cityId: "lagos" },
  parcels: [
    { pieces: "1", weightKg: "1", lengthCm: "20", widthCm: "20", heightCm: "20", contents: "Shoes", value: "100" },
  ],
  method: "transfer",
  receipt: "TRF 0099",
  termsAccepted: true,
  dutiesAccepted: false,
};
const requestId = "11111111-1111-4111-8111-111111111111";
const book = (change: object = {}, formChange: object = {}) =>
  bookWalkIn({ requestId, tier: "standard", amountMinor: 450000, ...change, form: { ...form, ...formChange } });

beforeEach(() => {
  vi.clearAllMocks();
  m.staff.mockResolvedValue({ ok: true, actor: { id: "staff-1", roles: ["office_manager"] } });
  m.scope.mockResolvedValue({ available: true, originCities: ["calabar"] });
  m.price.mockImplementation(async (bookings: { serviceTier: string }[]) =>
    bookings.map((booking) =>
      booking.serviceTier === "standard"
        ? {
            ok: true,
            booking,
            routeId: "calabar__lagos__standard",
            amountMinor: 450000,
            currency: "NGN",
            breakdown: { lines: [] },
            transitDaysMin: 1,
            transitDaysMax: 2,
          }
        : { ok: false, code: "route_not_serviceable", message: "No active route" },
    ),
  );
  m.compliance.mockResolvedValue({
    international: false,
    dutiesPayer: null,
    declaredMinor: 0,
    kyc: { required: false },
  });
  m.methods.mockResolvedValue(["cash", "transfer"]);
  m.lock.mockResolvedValue(["quote-1"]);
  m.rpc.mockResolvedValue({ data: "shipment-1", error: null });
  m.labels.mockResolvedValue([{ trackingId: "JMS-NG-NG-000432" }]);
});

describe("booking a walk-in", () => {
  it("books in the staff member's name, returns the ticket and audits it without personal details", async () => {
    expect(await book()).toMatchObject({ ok: true, trackingId: "JMS-NG-NG-000432", amountMinor: 450000 });
    expect(m.lock.mock.calls[0]![1]).toEqual({ staffId: "staff-1", senderEmail: "ada@example.com" });
    expect(m.rpc).toHaveBeenCalledWith("book_quote_at_counter", {
      p_quote_id: "quote-1",
      p_method: "transfer",
      p_receipt: "TRF 0099",
      p_request_id: requestId,
      p_staff: "staff-1",
    });
    const audit = JSON.stringify(m.audit.mock.calls[0]);
    expect(audit).toContain("walk_in_booked");
    expect(audit).not.toMatch(/Ada|Bello|2348|Market/);
  });

  it.each([
    ["a price that moved since staff read it out", { amountMinor: 440000 }, {}, /price changed/],
    ["a service that is not open", { tier: "sea" }, {}, /not open on this route/],
    ["a payment method JMS does not accept", {}, { method: "pos" }, /do not accept/],
    ["a transfer without its reference", {}, { receipt: "" }, /transfer reference/],
    [
      "a city outside the staff member's locations",
      {},
      { from: { ...form.from, cityId: "lagos" } },
      /outside the locations/,
    ],
  ])("saves nothing for %s", async (_what, change, formChange, message) => {
    const result = await book(change, formChange);
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(message) });
    expect(m.lock).not.toHaveBeenCalled();
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("holds shipments abroad to the duties notice and the identity check", async () => {
    m.compliance.mockResolvedValue({ international: true, kyc: { required: false } });
    expect(await book()).toMatchObject({ ok: false, message: expect.stringMatching(/duties/) });
    m.compliance.mockResolvedValue({ international: true, kyc: { required: true } });
    expect(await book({}, { dutiesAccepted: true })).toMatchObject({
      ok: false,
      message: expect.stringMatching(/identity/),
    });
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("explains a used reference and a database that is not updated yet", async () => {
    m.rpc.mockResolvedValue({ error: { code: "23505", message: 'violates "payments_provider_transaction"' } });
    expect(await book()).toMatchObject({ ok: false, message: expect.stringMatching(/already used/) });
    m.methods.mockResolvedValue(null);
    expect(await book()).toMatchObject({ ok: false, message: expect.stringMatching(/latest database update/) });
    expect(m.audit).not.toHaveBeenCalled();
  });

  it("is for staff only", async () => {
    m.staff.mockResolvedValue({ ok: false });
    expect((await book()).ok).toBe(false);
    expect((await priceWalkIn({})).ok).toBe(false);
    expect(m.price).not.toHaveBeenCalled();
  });
});

describe("pricing a walk-in", () => {
  const ask = () => priceWalkIn({ fromCityId: "calabar", toCityId: "lagos", parcels: form.parcels });

  it("offers only the services that are open", async () => {
    expect(await ask()).toMatchObject({ ok: true, options: [{ tier: "standard", amountMinor: 450000 }] });
  });

  it("names goods that cannot be sent, ahead of services that are closed", async () => {
    m.price.mockResolvedValue([
      { ok: false, code: "route_not_serviceable", message: "No active route" },
      { ok: false, code: "prohibited_item", message: "“Fireworks” cannot be shipped." },
    ]);
    expect(await ask()).toEqual({ ok: false, message: "“Fireworks” cannot be shipped." });
  });
});
