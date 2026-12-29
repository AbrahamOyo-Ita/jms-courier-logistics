import { apiHandler } from "@/server/api/http";
import { getTracking } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const GET = apiHandler<{ trackingId: string }>((ctx, _req, p) => getTracking(ctx, p.trackingId));
