import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  staff: vi.fn(),
  audit: vi.fn(),
  tag: vi.fn(),
  path: vi.fn(),
  rows: [] as { original: string; value: string }[],
  upsert: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.path, revalidateTag: m.tag }));
vi.mock("@/lib/security/server/staff-guard", () => ({ requireStaffActor: m.staff }));
vi.mock("@/server/security/audit", () => ({ recordAudit: m.audit }));
vi.mock("@/server/db", () => ({
  adminDb: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          Object.assign(Promise.resolve({ data: m.rows, error: null }), {
            maybeSingle: async () => ({ data: null, error: null }),
          }),
      }),
      upsert: async (value: unknown) => m.upsert(table, value) ?? { error: null },
      delete: () => ({
        eq: () => ({ eq: async (_: string, original: string) => m.remove(original) ?? { error: null } }),
      }),
    }),
  }),
}));

import { textPage } from "@/lib/cms/page-catalog";
import { savePageTexts, saveSiteSetting } from "./admin-page-text";

const heading = textPage("pricing")!.sections[0]!.items[0]!.text;
const save = (original: string, value: string, page = "pricing") =>
  savePageTexts({ page, changes: [{ original, value }] });

beforeEach(() => {
  vi.clearAllMocks();
  m.rows = [];
  m.staff.mockResolvedValue({ ok: true, actor: { id: "staff-1", roles: ["super_admin"], scopes: [] } });
});

describe("savePageTexts", () => {
  it("saves, records who did it and refreshes only that page", async () => {
    expect(await save(heading, "Fair prices for everyone.")).toMatchObject({ ok: true });
    expect(m.upsert).toHaveBeenCalledWith("page_texts", [
      expect.objectContaining({
        page: "pricing",
        original: heading,
        value: "Fair prices for everyone.",
        updated_by: "staff-1",
      }),
    ]);
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "page_text_updated", entityId: "pricing" }));
    expect(m.tag).toHaveBeenCalledWith("page-text:pricing");
    expect(m.path).toHaveBeenCalledWith("/pricing");
    expect(m.path).not.toHaveBeenCalledWith("/", "layout");
  });

  it("puts the original back by removing the change", async () => {
    m.rows = [{ original: heading, value: "Fair prices." }];
    expect(await save(heading, heading)).toMatchObject({ ok: true });
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.remove).toHaveBeenCalledWith(heading);
  });

  it("refreshes the whole site for wording that many pages share", async () => {
    const words = textPage("site")!.sections[0]!.items.find((i) => i.kind === "heading")!.text;
    expect(await save(words, "New words", "site")).toMatchObject({ ok: true });
    expect(m.path).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses wording that is not on the page, empty wording, and people without access", async () => {
    expect(await save("Not on this page", "x")).toMatchObject({ ok: false });
    expect(await save(heading, "   ")).toMatchObject({ ok: false });
    m.staff.mockResolvedValue({ ok: false });
    expect(await save(heading, "Hello")).toMatchObject({ ok: false });
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  });
});

describe("saveSiteSetting", () => {
  it("lets operations change the price list but not the contact details", async () => {
    await saveSiteSetting("price_examples", {
      parcel: { actualKg: 2, lengthCm: 30, widthCm: 20, heightCm: 15 },
      routes: [{ originCityId: "lagos", destinationCityId: "abuja" }],
    });
    expect(m.staff).toHaveBeenLastCalledWith(expect.arrayContaining(["operations_manager"]));
    expect(m.upsert).toHaveBeenCalledWith("site_settings", expect.objectContaining({ key: "price_examples" }));
    await saveSiteSetting("contact", {
      phone: "+234 904 605 8884",
      whatsapp: "",
      email: "a@b.co",
      hours: "",
      socials: {},
    });
    expect(m.staff).toHaveBeenLastCalledWith(["super_admin", "country_admin"]);
  });

  it("keeps only the code from a pasted Google tag, and refuses anything else", async () => {
    await saveSiteSetting("search", {
      google: '<meta name="google-site-verification" content="abc-123_X" />',
      bing: "",
    });
    expect(m.upsert).toHaveBeenCalledWith(
      "site_settings",
      expect.objectContaining({ value: { google: "abc-123_X", bing: "" } }),
    );
    expect(await saveSiteSetting("search", { google: "<script>", bing: "" })).toMatchObject({ ok: false });
    expect(await saveSiteSetting("toString" as never, {})).toMatchObject({ ok: false });
  });
});
