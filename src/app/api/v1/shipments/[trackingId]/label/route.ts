import { apiHandler } from "@/server/api/http";
import { getLabel } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const GET = apiHandler<{ trackingId: string }>((ctx, req, p) => getLabel(ctx, p.trackingId, req));
