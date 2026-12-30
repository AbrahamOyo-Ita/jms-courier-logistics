import "server-only";

import { COUNTER_METHODS, type CounterMethod } from "@/lib/payments/counter";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const COUNTER_NOT_READY =
  "Walk-in booking needs the latest database update. Ask the JMS technical team to apply it.";

/** Which ways of paying the counters accept, or null before the database update is applied. */
export async function getCounterMethods(): Promise<CounterMethod[] | null> {
  if (!adminConfigured()) return null;
  const { data, error } = await adminDb().from("counter_payment_methods").select("method").eq("is_enabled", true);
  if (error) {
    console.error(JSON.stringify({ level: "error", msg: "counter_methods_unavailable", code: error.code }));
    return null;
  }
  return COUNTER_METHODS.filter((m) => data.some((row) => row.method === m));
}

/** What to tell staff when Postgres refuses a counter payment. Nothing is saved when it does. */
export function counterProblem(error: { code?: string; message?: string }): string {
  const text = error.message ?? "";
  if (text.includes("payments_provider_transaction"))
    return "This payment reference was already used for another booking. Check it, and enter the one for this payment.";
  if (text.includes("reference is required")) return "Enter the payment reference.";
  if (text.includes("not accepted")) return "JMS counters do not accept this way of paying at the moment.";
  if (text.includes("Route is closed")) return "This route has just closed. Nothing was booked.";
  if (["PGRST202", "42883"].includes(error.code ?? "")) return COUNTER_NOT_READY;
  console.error(JSON.stringify({ level: "error", msg: "counter_payment_failed", code: error.code }));
  return "It could not be saved. Nothing was recorded, so you can try again.";
}
