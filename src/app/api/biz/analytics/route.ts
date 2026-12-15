import { toCsv } from "@/lib/csv";
import { getMerchantContext } from "@/server/merchant/context";
import { analyticsCsvRows, getMerchantAnalytics } from "@/server/merchant/analytics";
import { getNetwork } from "@/server/network/repository";

/** CSV export of the business's monthly volume, spend, on-time rate and top routes. */
export async function GET(request: Request) {
  const ctx = await getMerchantContext();
  if (!ctx) return new Response(null, { status: 401 });
  const months = Math.min(24, Math.max(1, Number(new URL(request.url).searchParams.get("months")) || 12));
  const [{ monthly, top }, net] = await Promise.all([getMerchantAnalytics(ctx.org.id, months), getNetwork()]);
  const names = new Map(net.cities.map((c) => [c.id, c.name]));
  const { headers, rows } = analyticsCsvRows(monthly, top, (id) => names.get(id) ?? id);
  return new Response(toCsv(headers, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jms-analytics-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
