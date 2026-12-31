"use client";

import * as React from "react";

import { TILE } from "@/components/admin/ticket-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  COUNTER_METHOD_META,
  COUNTER_METHODS,
  MAX_RECEIPT,
  MIN_RECEIPT,
  type CounterMethod,
} from "@/lib/payments/counter";
import { formatMoney } from "@/lib/pricing/engine";

/** Records the balance a walk-in customer has just paid at the counter. */
export function CollectBalance({
  charge,
  disabled,
  onCollect,
}: {
  charge: { id: string; amount_minor: number; currency: "NGN" | "GHS"; tracking_id: string | null };
  disabled: boolean;
  onCollect: (input: { chargeId: string; method: CounterMethod; receipt: string }) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [method, setMethod] = React.useState<CounterMethod>("cash");
  const [receipt, setReceipt] = React.useState("");
  const needs = COUNTER_METHOD_META[method].receipt;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="h-8 rounded-lg bg-blue-700 px-3 text-xs font-bold text-white disabled:opacity-50"
        >
          Record payment
        </button>
      </DialogTrigger>
      <DialogContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            onCollect({ chargeId: charge.id, method, receipt: needs ? receipt : "" });
          }}
          className="grid gap-5"
        >
          <DialogHeader>
            <DialogTitle>Record {formatMoney(charge.amount_minor, charge.currency)}</DialogTitle>
            <DialogDescription>
              The balance on {charge.tracking_id ?? "this shipment"}. Record it once you have the money.
            </DialogDescription>
          </DialogHeader>
          <div role="group" aria-label="How the customer paid" className="grid gap-2 sm:grid-cols-3">
            {COUNTER_METHODS.map((m) => (
              <button key={m} type="button" aria-pressed={m === method} onClick={() => setMethod(m)} className={TILE}>
                {COUNTER_METHOD_META[m].label}
              </button>
            ))}
          </div>
          {needs ? (
            <Field label={needs.label} hint={needs.hint} required>
              {({ invalid: _invalid, ...p }) => (
                <Input
                  {...p}
                  value={receipt}
                  onChange={(e) => setReceipt(e.target.value)}
                  autoComplete="off"
                  maxLength={MAX_RECEIPT}
                  className="font-mono"
                />
              )}
            </Field>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={needs !== null && receipt.trim().length < MIN_RECEIPT}>
              Payment received
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
