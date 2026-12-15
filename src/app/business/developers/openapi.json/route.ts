import { buildOpenApiDocument } from "@/lib/developers/openapi";
import { getNetwork } from "@/server/network/repository";

/** The JMS API's OpenAPI 3.1 document as JSON (rendered at /business/developers/reference). */
export const revalidate = 300;

export async function GET() {
  const doc = buildOpenApiDocument(await getNetwork());
  return Response.json(doc, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
