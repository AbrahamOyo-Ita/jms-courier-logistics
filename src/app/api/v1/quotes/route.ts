import { apiHandler } from "@/server/api/http";
import { createQuote } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const POST = apiHandler((ctx, _req, _p, body) => createQuote(ctx, body));
