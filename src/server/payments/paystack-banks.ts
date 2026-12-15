import "server-only";

/**
 * Payout bank accounts (Phase 2 rule 3): bank list and account-name lookup through
 * Paystack's resolve-account API, so riders and partners are paid to an account
 * whose holder name JMS has seen. Nigeria (NGN) only for now; other countries are a
 * [PLACEHOLDER] until JMS chooses their payout rails.
 */

export type Bank = { code: string; name: string };
export type ResolveResult =
  | { ok: true; accountName: string; accountNumber: string; bankCode: string }
  | { ok: false; reason: "unavailable" | "not_found" | "invalid" | "error"; message: string };

const API = "https://api.paystack.co";

export function paystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export async function listBanks(): Promise<Bank[]> {
  if (!paystackConfigured()) return [];
  const res = await fetch(`${API}/bank?country=nigeria&currency=NGN&perPage=200`, {
    headers: { authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
    // Bank lists change rarely.
    next: { revalidate: 86_400 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    data?: { code: string; name: string; active?: boolean; is_deleted?: boolean }[];
  };
  return (json.data ?? [])
    .filter((b) => b.active !== false && !b.is_deleted)
    .map((b) => ({ code: b.code, name: b.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function resolveAccount(accountNumber: string, bankCode: string): Promise<ResolveResult> {
  if (!/^\d{10}$/.test(accountNumber))
    return { ok: false, reason: "invalid", message: "Account numbers have 10 digits." };
  if (!/^[0-9A-Za-z]{2,10}$/.test(bankCode)) return { ok: false, reason: "invalid", message: "Choose your bank." };
  if (!paystackConfigured()) {
    return {
      ok: false,
      reason: "unavailable",
      message: "Bank verification isn't switched on yet. You can save your application and finish this step later.",
    };
  }
  try {
    const url = `${API}/bank/resolve?${new URLSearchParams({ account_number: accountNumber, bank_code: bankCode })}`;
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json().catch(() => ({}))) as { status?: boolean; data?: { account_name?: string } };
    if (res.ok && json.status && json.data?.account_name) {
      return { ok: true, accountName: json.data.account_name, accountNumber, bankCode };
    }
    if (res.status === 422 || res.status === 400) {
      return { ok: false, reason: "not_found", message: "We couldn't find that account. Check the number and bank." };
    }
    return { ok: false, reason: "error", message: "Bank verification failed. Please try again." };
  } catch {
    return { ok: false, reason: "error", message: "Bank verification timed out. Please try again." };
  }
}

/** Loose match between the verified account name and the applicant's name (review aid, not a block). */
export function namesLookAlike(accountName: string, fullName: string): boolean {
  const words = (s: string) =>
    new Set(
      s
        .toUpperCase()
        .split(/[^A-Z]+/)
        .filter((w) => w.length > 1),
    );
  const a = words(accountName);
  return [...words(fullName)].filter((w) => a.has(w)).length >= 2;
}
