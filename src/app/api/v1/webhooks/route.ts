import { apiHandler } from "@/server/api/http";
import { createWebhook, listWebhooks } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const GET = apiHandler((ctx) => listWebhooks(ctx));
export const POST = apiHandler((ctx, _req, _p, body) => createWebhook(ctx, body), { idempotent: true });
