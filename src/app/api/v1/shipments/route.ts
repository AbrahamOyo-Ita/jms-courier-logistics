import { apiHandler } from "@/server/api/http";
import { createShipment, listShipments } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const GET = apiHandler((ctx, req) => listShipments(ctx, req));
export const POST = apiHandler((ctx, _req, _p, body) => createShipment(ctx, body), { idempotent: true });
