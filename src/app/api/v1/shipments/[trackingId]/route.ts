import { apiHandler } from "@/server/api/http";
import { getShipment } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const GET = apiHandler<{ trackingId: string }>((ctx, _req, p) => getShipment(ctx, p.trackingId));
