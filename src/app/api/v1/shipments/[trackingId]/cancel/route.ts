import { apiHandler } from "@/server/api/http";
import { cancelShipment } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const POST = apiHandler<{ trackingId: string }>((ctx, _req, p, body) => cancelShipment(ctx, p.trackingId, body), {
  idempotent: true,
});
