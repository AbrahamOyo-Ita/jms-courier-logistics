/**
 * Money that staff take by hand at a JMS counter. Card and online payments go through a
 * provider instead. Which of these the counters accept is data: a super admin edits it under
 * Settings, Compliance and fees (counter_payment_methods).
 */
export const COUNTER_METHODS = ["cash", "transfer", "pos"] as const;
export type CounterMethod = (typeof COUNTER_METHODS)[number];

export const COUNTER_METHOD_META: Record<
  CounterMethod,
  { label: string; paidBy: string; receipt: { label: string; hint: string } | null }
> = {
  cash: { label: "Cash", paidBy: "in cash", receipt: null },
  transfer: {
    label: "Bank transfer",
    paidBy: "by bank transfer",
    receipt: { label: "Transfer reference", hint: "Copy it from the bank alert once the money has arrived." },
  },
  pos: {
    label: "POS",
    paidBy: "by POS",
    receipt: { label: "POS reference", hint: "The RRN or reference number printed on the slip." },
  },
};

/** Shortest reference staff may write down; Postgres checks the same (private.counter_receipt). */
export const MIN_RECEIPT = 4;
export const MAX_RECEIPT = 64;

export const isCounterMethod = (provider: unknown): provider is CounterMethod =>
  COUNTER_METHODS.includes(provider as CounterMethod);

/** The provider sends the money back itself, or staff hand it back and record it. */
export const isRefundable = (provider: unknown): provider is CounterMethod | "paystack" | "flutterwave" =>
  provider === "paystack" || provider === "flutterwave" || isCounterMethod(provider);
