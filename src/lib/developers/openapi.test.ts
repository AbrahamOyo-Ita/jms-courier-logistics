import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CITIES, COUNTRIES, ROUTES } from "@/lib/network/seed";
import { quoteRequestSchema } from "@/lib/quotes/schema";
import { TRACKING_ID_PATTERN } from "@/lib/tracking/tracking-id";
import { MILESTONES } from "@/lib/tracking/statuses";

import {
  buildOpenApiDocument,
  EXAMPLE_TRACKING_ID,
  EXAMPLE_WEBHOOK_PAYLOAD,
  HTTP_METHODS,
  isRef,
  listOperations,
  operationsByTag,
  resolveRef,
  WEBHOOK_EVENTS,
  type OpenApiDocument,
} from "./openapi";

const net = { countries: COUNTRIES, cities: CITIES, routes: ROUTES };
const doc = buildOpenApiDocument(net);

function collectRefs(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => collectRefs(n, out));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") out.push(v);
      else collectRefs(v, out);
    }
  }
  return out;
}

describe("OpenAPI document", () => {
  it("is OpenAPI 3.1.0 with info, servers and paths", () => {
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.info.title).toBeTruthy();
    expect(doc.info.version).toBeTruthy();
    expect(doc.servers.length).toBeGreaterThan(0);
    expect(Object.keys(doc.paths).length).toBeGreaterThan(0);
  });

  it("round-trips through JSON unchanged", () => {
    expect(JSON.parse(JSON.stringify(doc))).toEqual(doc);
  });

  it("gives every operation a unique operationId, a known tag and at least one response", () => {
    const ids = new Set<string>();
    const tagNames = new Set(doc.tags.map((t) => t.name));
    const all = [...listOperations(doc), ...listOperations({ ...doc, paths: doc.webhooks } as OpenApiDocument)];
    for (const { op, path, method } of all) {
      expect(op.operationId, `${method} ${path}`).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
      expect(ids.has(op.operationId), `duplicate ${op.operationId}`).toBe(false);
      ids.add(op.operationId);
      expect(Object.keys(op.responses).length, op.operationId).toBeGreaterThan(0);
      for (const t of op.tags) expect(tagNames.has(t), `${op.operationId} tag ${t}`).toBe(true);
    }
  });

  it("only uses valid HTTP methods as path item keys", () => {
    for (const item of Object.values(doc.paths)) {
      for (const k of Object.keys(item)) expect(HTTP_METHODS).toContain(k);
    }
  });

  it("resolves every $ref", () => {
    const refs = collectRefs(doc);
    expect(refs.length).toBeGreaterThan(10);
    for (const r of refs) expect(resolveRef(doc, r), r).toBeDefined();
  });

  it("declares every path template parameter as a required path parameter", () => {
    for (const { path, op } of listOperations(doc)) {
      const names = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const params = (op.parameters ?? []).map((p) =>
        isRef(p) ? resolveRef<{ name: string; in: string; required?: boolean }>(doc, p.$ref)! : p,
      );
      for (const n of names) {
        const p = params.find((x) => x.in === "path" && x.name === n);
        expect(p, `${op.operationId} {${n}}`).toBeDefined();
        expect(p!.required).toBe(true);
      }
    }
  });

  it("covers quotes, shipments, labels, tracking and webhooks", () => {
    const groups = operationsByTag(doc);
    for (const name of ["Quotes", "Shipments", "Labels", "Tracking", "Webhooks"]) {
      expect(groups.find((g) => g.tag.name === name)?.operations.length, name).toBeGreaterThan(0);
    }
  });

  it("stays consistent with the domain", () => {
    const schemas = doc.components.schemas;
    expect(schemas.TrackingId!.pattern).toBe(TRACKING_ID_PATTERN.source);
    expect(TRACKING_ID_PATTERN.test(EXAMPLE_TRACKING_ID)).toBe(true);
    expect(schemas.ShipmentStatus!.enum).toEqual(expect.arrayContaining([...MILESTONES]));
    expect(schemas.Money!.properties!.amount!.type).toBe("integer");
    expect(Object.keys(schemas.QuoteRequest!.properties!).sort()).toEqual(Object.keys(quoteRequestSchema.shape).sort());
  });

  it("uses examples that the real schemas accept", () => {
    const quoteExample = doc.paths["/quotes"]!.post!.requestBody!.content["application/json"]!.example;
    expect(quoteRequestSchema.safeParse(quoteExample).success).toBe(true);
    expect(TRACKING_ID_PATTERN.test(EXAMPLE_WEBHOOK_PAYLOAD.data.trackingId)).toBe(true);
    expect(Object.keys(doc.webhooks).sort()).toEqual(WEBHOOK_EVENTS.map((e) => e.type).sort());
  });

  it("prices the example quote with integer minor units from the engine", () => {
    const res = doc.paths["/quotes"]!.post!.responses["200"]!;
    const example = (isRef(res) ? undefined : res.content?.["application/json"]?.example) as {
      options: { total: { amount: number; currency: string } }[];
    };
    expect(example.options.length).toBeGreaterThan(0);
    for (const o of example.options) {
      expect(Number.isInteger(o.total.amount)).toBe(true);
      expect(o.total.amount).toBeGreaterThan(0);
    }
  });
});
