import { apiHandler } from "@/server/api/http";
import { deleteWebhook } from "@/server/api/endpoints";

export const runtime = "nodejs";
export const DELETE = apiHandler<{ endpointId: string }>((ctx, _req, p) => deleteWebhook(ctx, p.endpointId));
