import { describe, expect, it } from "vitest";

import { bankVerifySchema, maskAccountNumber } from "./bank";
import { businessDetailsSchema, missingKyb } from "./business";
import {
  COURIER_MISSING,
  COURIER_STEP_IDS,
  courierAreasSchema,
  courierCompanySchema,
  courierFleetSchema,
  courierOutstanding,
  courierOrgPatch,
  courierRowsToDraft,
  courierSaveSchema,
  courierStepPatch,
} from "./courier";
import {
  canVisit,
  draftKey,
  draftReducer,
  parseDraft,
  serializeDraft,
  stepAfter,
  stepBefore,
  type DraftState,
} from "./draft";
import { isOwnKycPath, kycConfirmSchema, kycPath, kycUploadRequestSchema } from "./kyc";
import { mapMissing, parseMissingCodes } from "./missing";
import {
  RIDER_MISSING,
  RIDER_STEP_IDS,
  ageOn,
  isRiderStep,
  latestDobFor,
  riderPersonalSchema,
  riderOutstanding,
  riderRowToDraft,
  riderSaveSchema,
  riderStepPatch,
  riderVehicleSchema,
  type RiderStepId,
} from "./rider";
import { applicationAction, nextStepCopy, reviewStages } from "./status";

const USER = "6f1c2a52-6c1d-4a3e-9b7a-0d2f4c1e9a10";
const FILE = "0b8f4e0c-3d2a-4f6b-8c1e-2a9d7e5f1b34";
const ORG = "9a7e3c1d-2b4f-4e6a-8d0c-1f3b5a7c9e21";

describe("kyc", () => {
  it("accepts a valid personal document request", () => {
    const r = kycUploadRequestSchema.safeParse({ kind: "id_card", contentType: "image/jpeg", size: 2000 });
    expect(r.success).toBe(true);
  });
  it("refuses too large, wrong type, PDF selfies and empty files", () => {
    expect(
      kycUploadRequestSchema.safeParse({ kind: "id_card", contentType: "image/jpeg", size: 10 * 1024 * 1024 + 1 })
        .success,
    ).toBe(false);
    expect(kycUploadRequestSchema.safeParse({ kind: "id_card", contentType: "image/gif", size: 10 }).success).toBe(
      false,
    );
    expect(kycUploadRequestSchema.safeParse({ kind: "selfie", contentType: "application/pdf", size: 10 }).success).toBe(
      false,
    );
    expect(kycUploadRequestSchema.safeParse({ kind: "id_card", contentType: "image/png", size: 0 }).success).toBe(
      false,
    );
    expect(kycUploadRequestSchema.safeParse({ kind: "passport", contentType: "image/png", size: 5 }).success).toBe(
      false,
    );
  });
  it("requires an organization for company documents and refuses one for personal ones", () => {
    expect(
      kycUploadRequestSchema.safeParse({ kind: "cac_certificate", contentType: "application/pdf", size: 5 }).success,
    ).toBe(false);
    expect(
      kycUploadRequestSchema.safeParse({
        kind: "cac_certificate",
        contentType: "application/pdf",
        size: 5,
        organizationId: ORG,
      }).success,
    ).toBe(true);
    expect(
      kycUploadRequestSchema.safeParse({ kind: "selfie", contentType: "image/jpeg", size: 5, organizationId: ORG })
        .success,
    ).toBe(false);
  });
  it("builds paths in the user's folder and only accepts their own", () => {
    const p = kycPath(USER, FILE, "image/webp");
    expect(p).toBe(`${USER}/${FILE}.webp`);
    expect(isOwnKycPath(p, USER, "image/webp")).toBe(true);
    expect(isOwnKycPath(p, USER, "image/jpeg")).toBe(false);
    expect(isOwnKycPath(p, ORG, "image/webp")).toBe(false);
    expect(isOwnKycPath(`${USER}/../${FILE}.webp`, USER, "image/webp")).toBe(false);
    expect(kycConfirmSchema.safeParse({ kind: "selfie", contentType: "image/webp", size: 9, path: p }).success).toBe(
      true,
    );
    expect(
      kycConfirmSchema.safeParse({ kind: "selfie", contentType: "image/webp", size: 9, path: "x/y.webp" }).success,
    ).toBe(false);
  });
});

describe("missing codes", () => {
  it("parses the database message", () => {
    expect(parseMissingCodes("Application incomplete: phone, bank, selfie")).toEqual(["phone", "bank", "selfie"]);
    expect(parseMissingCodes("Verification incomplete: director_id")).toEqual(["director_id"]);
    expect(parseMissingCodes("permission denied")).toBeNull();
    expect(parseMissingCodes(undefined)).toBeNull();
  });
  it("maps every rider code to a real step, and unknown codes to none", () => {
    for (const t of Object.values(RIDER_MISSING)) expect(RIDER_STEP_IDS).toContain(t.step);
    for (const t of Object.values(COURIER_MISSING)) expect(COURIER_STEP_IDS).toContain(t.step);
    expect(mapMissing(["drivers_licence", "mystery_thing"], RIDER_MISSING)).toEqual([
      { code: "drivers_licence", step: "licence", label: "Upload your driver's licence" },
      { code: "mystery_thing", step: null, label: "mystery thing" },
    ]);
  });
  it("covers every code the rider submit function can raise", () => {
    for (const code of [
      "phone",
      "vehicle",
      "vehicle_registration",
      "service_city",
      "bank",
      "consent",
      "id_card",
      "drivers_licence",
      "selfie",
    ])
      expect(RIDER_MISSING[code]).toBeDefined();
    for (const code of ["service_areas", "contact", "fleet", "bank", "consent", "operating_licence"])
      expect(COURIER_MISSING[code]).toBeDefined();
  });
});

describe("rider", () => {
  it("computes age on a date", () => {
    expect(ageOn("2008-12-13", "2026-12-13")).toBe(18);
    expect(ageOn("2008-12-14", "2026-12-13")).toBe(17);
    expect(ageOn("2000-02-29", "2026-02-28")).toBe(25);
    expect(latestDobFor(18, "2026-12-13")).toBe("2008-12-13");
    expect(latestDobFor(18, "2024-02-29")).toBe("2006-02-28");
  });
  it("validates personal details with the minimum age", () => {
    const schema = riderPersonalSchema("2026-12-13");
    const ok = {
      dateOfBirth: "1995-05-01",
      homeAddress: "12 Marian Road, Calabar",
      emergencyContactName: "Ada Bassey",
      emergencyContactPhone: "+2348031234567",
    };
    expect(schema.safeParse(ok).success).toBe(true);
    expect(schema.safeParse({ ...ok, dateOfBirth: "2010-01-01" }).success).toBe(false);
    expect(schema.safeParse({ ...ok, dateOfBirth: "2027-01-01" }).success).toBe(false);
    expect(schema.safeParse({ ...ok, emergencyContactPhone: "0803" }).success).toBe(false);
  });
  it("normalises vehicle plates to upper case", () => {
    const r = riderVehicleSchema.parse({
      vehicleType: "motorcycle",
      vehicleRegistration: " crs 123 ab ",
      plateNumber: "abc-123xy",
    });
    expect(r).toEqual({ vehicleType: "motorcycle", vehicleRegistration: "CRS 123 AB", plateNumber: "ABC-123XY" });
    expect(
      riderVehicleSchema.safeParse({ vehicleType: "bus", vehicleRegistration: "ABC", plateNumber: "ABC" }).success,
    ).toBe(false);
  });
  it("turns a step into a patch of granted columns only", () => {
    const now = new Date("2026-12-13T10:00:00Z");
    const schema = riderSaveSchema("2026-12-13");
    const personal = schema.parse({
      step: "personal",
      next: "phone",
      values: {
        dateOfBirth: "1995-05-01",
        homeAddress: "12 Marian Road",
        emergencyContactName: "Ada",
        emergencyContactPhone: "+2348031234567",
      },
    });
    expect(riderStepPatch(personal, now)).toEqual({
      current_step: "phone",
      personal: {
        date_of_birth: "1995-05-01",
        home_address: "12 Marian Road",
        emergency_contact_name: "Ada",
        emergency_contact_phone: "+2348031234567",
      },
    });
    const consent = schema.parse({
      step: "consent",
      next: "review",
      values: { dataProcessing: true, backgroundChecks: true, conduct: true },
    });
    expect(riderStepPatch(consent, now)).toEqual({ current_step: "review", consent_at: now.toISOString() });
    const nav = schema.parse({ step: "selfie", next: "consent" });
    expect(riderStepPatch(nav, now)).toEqual({ current_step: "consent" });
    expect(schema.safeParse({ step: "consent", next: "review", values: { dataProcessing: true } }).success).toBe(false);
    // Extra keys never become columns.
    const sneaky = schema.parse({ step: "city", next: "bank", values: { serviceCityId: "lagos", status: "approved" } });
    expect(Object.keys(riderStepPatch(sneaky, now)).sort()).toEqual(["current_step", "service_city_id"]);
  });
  it("reads a row back into the draft", () => {
    expect(
      riderRowToDraft({
        status: "draft",
        current_step: "vehicle",
        personal: { date_of_birth: "1995-05-01", home_address: "x" },
        vehicle_type: "van",
        vehicle_registration: null,
        plate_number: "ABC",
        service_city_id: null,
        consent_at: null,
      }),
    ).toEqual({
      personal: {
        dateOfBirth: "1995-05-01",
        homeAddress: "x",
        emergencyContactName: undefined,
        emergencyContactPhone: undefined,
      },
      vehicle: { vehicleType: "van", vehicleRegistration: undefined, plateNumber: "ABC" },
    });
  });
});

describe("courier", () => {
  const company = {
    name: "Swift Haulage Ltd",
    countryCode: "NG",
    businessType: "limited_company",
    registrationNumber: "RC 1234567",
    address: "4 Wharf Road, Apapa, Lagos",
  };
  it("validates company details, with optional extras", () => {
    expect(courierCompanySchema.safeParse(company).success).toBe(true);
    expect(courierCompanySchema.safeParse({ ...company, website: "swift" }).success).toBe(false);
    expect(courierCompanySchema.safeParse({ ...company, yearEstablished: "15" }).success).toBe(false);
    expect(courierCompanySchema.parse({ ...company, website: "" }).website).toBeUndefined();
    expect(courierOrgPatch(courierCompanySchema.parse(company))).toEqual({
      name: "Swift Haulage Ltd",
      business_type: "limited_company",
      registration_number: "RC 1234567",
      address: "4 Wharf Road, Apapa, Lagos",
    });
  });
  it("needs a city, refuses same-city and duplicate routes", () => {
    expect(courierAreasSchema.safeParse({ serviceAreas: [], routes: [] }).success).toBe(false);
    expect(courierAreasSchema.safeParse({ serviceAreas: ["lagos"], routes: [] }).success).toBe(true);
    expect(
      courierAreasSchema.safeParse({
        serviceAreas: ["lagos"],
        routes: [{ originCityId: "lagos", destinationCityId: "lagos", modes: ["road"] }],
      }).success,
    ).toBe(false);
    const dup = { originCityId: "lagos", destinationCityId: "abuja", modes: ["road"] };
    expect(courierAreasSchema.safeParse({ serviceAreas: ["lagos"], routes: [dup, dup] }).success).toBe(false);
    expect(courierAreasSchema.safeParse({ serviceAreas: ["lagos"], routes: [{ ...dup, modes: [] }] }).success).toBe(
      false,
    );
  });
  it("needs vehicles or an explanation in the fleet summary", () => {
    expect(courierFleetSchema.safeParse({ motorcycles: 0, vans: 0, trucks: 0, other: 0 }).success).toBe(false);
    expect(courierFleetSchema.safeParse({ motorcycles: "3", vans: 0, trucks: 0, other: 0 }).success).toBe(true);
    expect(
      courierFleetSchema.safeParse({
        motorcycles: 0,
        vans: 0,
        trucks: 0,
        other: 0,
        notes: "We subcontract trucks per job",
      }).success,
    ).toBe(true);
    expect(courierFleetSchema.safeParse({ motorcycles: -1, vans: 0, trucks: 0, other: 0 }).success).toBe(false);
  });
  it("patches only granted application columns", () => {
    const now = new Date("2026-12-13T10:00:00Z");
    const areas = courierSaveSchema.parse({
      step: "areas",
      organizationId: ORG,
      next: "fleet",
      values: {
        serviceAreas: ["lagos", "abuja"],
        routes: [{ originCityId: "lagos", destinationCityId: "abuja", modes: ["road", "road", "air"] }],
      },
    });
    expect(courierStepPatch(areas, now)).toEqual({
      current_step: "fleet",
      service_areas: ["lagos", "abuja"],
      routes: [{ origin_city: "lagos", destination_city: "abuja", modes: ["road", "air"] }],
    });
    const comp = courierSaveSchema.parse({
      step: "company",
      next: "licence",
      values: { ...company, website: "https://swift.ng" },
    });
    expect(courierStepPatch(comp, now)).toEqual({ current_step: "licence", company: { website: "https://swift.ng" } });
    expect(
      courierSaveSchema.safeParse({
        step: "fleet",
        next: "contact",
        values: { motorcycles: 1, vans: 0, trucks: 0, other: 0 },
      }).success,
    ).toBe(false);
  });
  it("reads rows back into the draft", () => {
    const d = courierRowsToDraft({
      org: {
        name: "Swift",
        country_code: "NG",
        business_type: "limited_company",
        registration_number: "RC 1",
        address: "Apapa",
      },
      app: {
        company: { website: "https://swift.ng" },
        service_areas: ["lagos"],
        routes: [{ origin_city: "lagos", destination_city: "abuja", modes: ["road", "rocket"] }, { bad: true }],
        fleet: { motorcycles: 2 },
        contact: {},
        consent_at: null,
      },
    });
    expect(d.company?.website).toBe("https://swift.ng");
    expect(d.areas).toEqual({
      serviceAreas: ["lagos"],
      routes: [{ originCityId: "lagos", destinationCityId: "abuja", modes: ["road"] }],
    });
    expect(d.fleet).toEqual({ motorcycles: 2, vans: 0, trucks: 0, other: 0, notes: "" });
    expect(d.contact).toBeUndefined();
  });
});

describe("bank and business", () => {
  it("validates bank details", () => {
    expect(
      bankVerifySchema.safeParse({ bankCode: "058", bankName: "GTBank", accountNumber: "0123456789" }).success,
    ).toBe(true);
    expect(
      bankVerifySchema.safeParse({ bankCode: "058", bankName: "GTBank", accountNumber: "012345678" }).success,
    ).toBe(false);
    expect(bankVerifySchema.safeParse({ bankCode: "", bankName: "GTBank", accountNumber: "0123456789" }).success).toBe(
      false,
    );
    expect(maskAccountNumber("0123456789")).toBe("••••••6789");
  });
  it("validates business details and lists missing KYB documents", () => {
    expect(
      businessDetailsSchema.safeParse({
        organizationId: ORG,
        name: "Ada Stores",
        businessType: "sole_proprietor",
        registrationNumber: "BN 123",
        address: "1 Main Street, Uyo",
      }).success,
    ).toBe(true);
    expect(missingKyb(["director_id"])).toEqual(["cac_certificate", "proof_of_address"]);
  });
});

describe("draft reducer", () => {
  type V = { personal?: { a?: string } };
  const start: DraftState<RiderStepId, V> = {
    step: "personal",
    completed: [],
    values: {},
    save: "idle",
    savedAt: null,
  };
  it("saves a step, records it as completed and moves on", () => {
    const s = draftReducer(start, {
      type: "saved",
      step: "personal",
      next: "phone",
      values: { personal: { a: "x" } },
      at: "t",
      where: "device",
    });
    expect(s).toMatchObject({
      step: "phone",
      completed: ["personal"],
      values: { personal: { a: "x" } },
      save: "saved-device",
      savedAt: "t",
    });
    const again = draftReducer(s, { type: "saved", step: "personal", next: "phone", at: "t2", where: "server" });
    expect(again.completed).toEqual(["personal"]);
    expect(again.save).toBe("saved-server");
    expect(draftReducer(again, { type: "save-failed" }).save).toBe("error");
  });
  it("only lets people jump to completed steps or the first open one", () => {
    expect(canVisit(RIDER_STEP_IDS, ["personal"], "phone")).toBe(true);
    expect(canVisit(RIDER_STEP_IDS, ["personal"], "vehicle")).toBe(false);
    expect(canVisit(RIDER_STEP_IDS, ["personal", "phone"], "personal")).toBe(true);
    expect(stepAfter(RIDER_STEP_IDS, "review")).toBe("review");
    expect(stepBefore(RIDER_STEP_IDS, "personal")).toBe("personal");
    expect(stepAfter(RIDER_STEP_IDS, "personal")).toBe("phone");
  });
  it("round-trips through storage and rejects corrupt copies", () => {
    const s = draftReducer(start, {
      type: "saved",
      step: "personal",
      next: "phone",
      values: { personal: { a: "x" } },
      at: "t",
      where: "device",
    });
    const back = parseDraft<RiderStepId, V>(serializeDraft(s), isRiderStep);
    expect(back).toEqual({
      v: 1,
      step: "phone",
      completed: ["personal"],
      values: { personal: { a: "x" } },
      savedAt: "t",
    });
    expect(parseDraft("{nope", isRiderStep)).toBeNull();
    expect(parseDraft(JSON.stringify({ v: 2, step: "phone", values: {} }), isRiderStep)).toBeNull();
    expect(parseDraft(JSON.stringify({ v: 1, step: "launch", values: {} }), isRiderStep)).toBeNull();
    expect(
      parseDraft(JSON.stringify({ v: 1, step: "phone", values: {}, completed: ["phone", "evil"] }), isRiderStep)
        ?.completed,
    ).toEqual(["phone"]);
    expect(draftKey("rider", "u1")).toBe("jms-apply-rider:u1");
  });
});

describe("review status", () => {
  it("shows Submitted → Under review → Decision", () => {
    expect(reviewStages("submitted").map((s) => s.state)).toEqual(["done", "current", "upcoming"]);
    expect(reviewStages("approved").map((s) => s.state)).toEqual(["done", "done", "done"]);
    expect(reviewStages("rejected")[2]).toMatchObject({ state: "failed", label: "Changes needed" });
    expect(reviewStages("draft")[0]!.state).toBe("current");
  });
  it("offers the right next action", () => {
    expect(applicationAction("rider", "approved")).toEqual({ href: "/rider", label: "Open the rider app" });
    expect(applicationAction("partner", "approved")?.href).toBe("/partner");
    expect(applicationAction("partner", "rejected")).toEqual({
      href: "/partners/apply/courier",
      label: "Update and resubmit",
    });
    expect(applicationAction("rider", "suspended")).toBeNull();
    expect(nextStepCopy("rider", "suspended")).toMatch(/paused/);
  });
});

describe("outstanding items", () => {
  it("lists what a rider still needs, in step order", () => {
    expect(
      riderOutstanding({ values: {}, documents: [], payoutVerified: false, phoneVerified: false, today: "2026-12-13" }),
    ).toEqual([
      "personal",
      "phone",
      "id_card",
      "drivers_licence",
      "vehicle",
      "service_city",
      "bank",
      "selfie",
      "consent",
    ]);
    expect(
      riderOutstanding({
        values: {
          personal: {
            dateOfBirth: "1990-01-01",
            homeAddress: "12 Marian Road",
            emergencyContactName: "Ada",
            emergencyContactPhone: "+2348031234567",
          },
          vehicle: { vehicleType: "van", vehicleRegistration: "ABC 123", plateNumber: "ABC 123" },
          city: { serviceCityId: "lagos" },
          consent: { dataProcessing: true, backgroundChecks: true, conduct: true },
        },
        documents: ["id_card", "drivers_licence", "selfie"],
        payoutVerified: true,
        phoneVerified: true,
        today: "2026-12-13",
      }),
    ).toEqual([]);
  });
  it("lists what a company still needs", () => {
    expect(
      courierOutstanding({ organizationId: null, values: {}, documents: [], payoutVerified: false, live: true }),
    ).toEqual(["company", "operating_licence", "service_areas", "fleet", "contact", "bank", "consent"]);
    for (const code of courierOutstanding({
      organizationId: null,
      values: {},
      documents: [],
      payoutVerified: false,
      live: true,
    }))
      expect(COURIER_MISSING[code]).toBeDefined();
    for (const code of riderOutstanding({ values: {}, documents: [], payoutVerified: false, phoneVerified: false }))
      expect(RIDER_MISSING[code]).toBeDefined();
  });
});
