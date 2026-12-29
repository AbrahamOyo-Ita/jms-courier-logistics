import { beforeEach, describe, expect, it, vi } from "vitest";

const result = vi.hoisted(() => ({ value: { count: 0 as number | null, error: null as unknown } }));

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/availability", () => ({ adminConfigured: () => true }));
vi.mock("@/server/db", () => {
  // Every filter returns the same awaitable query.
  const query: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(result.value).then(ok) };
  for (const method of ["select", "eq"]) query[method] = () => query;
  return { adminDb: () => ({ from: () => query, auth: { admin: { listUsers: async () => ({ data: { users: [] }, error: null }) } } }) };
});

import { GET } from "@/app/api/health/route";
import { dataReadiness } from "./readiness";

const migrations = async () => (await dataReadiness()).find((c) => c.id === "migrations");

describe("a database without its tables", () => {
  beforeEach(() => {
    result.value = { count: 0, error: null };
  });

  it("is not reported as ready (PostgREST gives a null count and no error)", async () => {
    result.value = { count: null, error: null };
    expect((await migrations())?.ok).toBe(false);
    expect((await GET()).status).toBe(503);
  });

  it("is reported as ready when the tables answer, even with no rows", async () => {
    expect((await migrations())?.ok).toBe(true);
    expect((await GET()).status).toBe(200);
  });
});
