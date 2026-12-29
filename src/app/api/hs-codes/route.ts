import { searchHsCodes } from "@/lib/customs/hs";
import { getHsCodes } from "@/server/customs/hs-repository";

/** HS code suggestions for an item description or a partial code: GET /api/hs-codes?q=… */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 120);
  const results = searchHsCodes(await getHsCodes(), q, 6);
  return Response.json({ results }, { headers: { "Cache-Control": "public, max-age=300" } });
}
