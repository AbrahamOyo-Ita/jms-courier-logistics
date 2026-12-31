"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { STORE_CURRENCIES } from "@/lib/buyship/schema";
import { createBuyShipRequest } from "@/server/actions/buy-ship";
import { SelectField } from "@/components/ui/form-fields";
import { NumberInput } from "@/components/ui/number-input";

const control =
  "mt-1 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15";
type Item = { productUrl: string; description: string; options: string; quantity: string; price: string; priceCurrency: (typeof STORE_CURRENCIES)[number] };
const emptyItem: Item = { productUrl: "", description: "", options: "", quantity: "1", price: "", priceCurrency: "USD" };

export function BuyShipRequestForm({ cities }: { cities: { id: string; name: string; countryCode: string }[] }) {
  const router = useRouter();
  const [items, setItems] = React.useState<Item[]>([{ ...emptyItem }]);
  const [cityId, setCityId] = React.useState("");
  const [address, setAddress] = React.useState({ name: "", phone: "", line1: "", line2: "" });
  const [note, setNote] = React.useState("");
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState("");
  const setItem = (i: number, k: keyof Item, v: string) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const parsedItems = items.map((x) => ({
      productUrl: x.productUrl.trim(),
      description: x.description.trim(),
      options: x.options.trim(),
      quantity: Number(x.quantity),
      unitPriceMinor: Math.round(Number(x.price.replace(/,/g, "")) * 100),
      priceCurrency: x.priceCurrency,
    }));
    if (parsedItems.some((x) => !Number.isFinite(x.unitPriceMinor) || x.unitPriceMinor < 0))
      return setError("Enter each price as a number, e.g. 89.99.");
    start(async () => {
      const r = await createBuyShipRequest({ items: parsedItems, destinationCityId: cityId, address, note });
      if (!r.ok) return setError(r.message);
      router.push(`/app/buy-and-ship/${r.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="space-y-4">
        <legend className="font-display text-lg font-bold">What should we buy?</legend>
        {items.map((it, i) => (
          <div key={i} className="rounded-2xl border bg-muted/30 p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold">Item {i + 1}</p>
              {items.length > 1 ? (
                <button type="button" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                  <Trash2 className="size-3.5" aria-hidden /> Remove
                </button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-6">
              <label className="text-xs font-medium sm:col-span-6">
                Product link
                <input required type="url" inputMode="url" value={it.productUrl} onChange={(e) => setItem(i, "productUrl", e.target.value)} placeholder="https://store.example.com/product/…" className={control} />
              </label>
              <label className="text-xs font-medium sm:col-span-4">
                What is it?
                <input required minLength={3} maxLength={500} value={it.description} onChange={(e) => setItem(i, "description", e.target.value)} placeholder="Men's running shoes" className={control} />
              </label>
              <label className="text-xs font-medium sm:col-span-2">
                Size, colour or variant
                <input maxLength={300} value={it.options} onChange={(e) => setItem(i, "options", e.target.value)} placeholder="UK 9, black" className={control} />
              </label>
              <label className="text-xs font-medium sm:col-span-2">
                Quantity
                <NumberInput required min={1} max={1000} value={it.quantity} onChange={(e) => setItem(i, "quantity", e.target.value)} className={control} />
              </label>
              <label className="text-xs font-medium sm:col-span-2">
                Price each (as on the store)
                <input required inputMode="decimal" value={it.price} onChange={(e) => setItem(i, "price", e.target.value)} placeholder="89.99" className={control} />
              </label>
              <label className="text-xs font-medium sm:col-span-2">
                Store currency
                <SelectField value={it.priceCurrency} onChange={(e) => setItem(i, "priceCurrency", e.target.value)} className={control}>
                  {STORE_CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </SelectField>
              </label>
            </div>
          </div>
        ))}
        {items.length < 20 ? (
          <button type="button" onClick={() => setItems((xs) => [...xs, { ...emptyItem, priceCurrency: xs[xs.length - 1]!.priceCurrency }])} className="inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold text-blue-700 dark:text-highlight hover:bg-muted">
            <Plus className="size-4" aria-hidden /> Add another item
          </button>
        ) : null}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-lg font-bold">Where should we deliver it?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            City
            <SelectField required value={cityId} onChange={(e) => setCityId(e.target.value)} className={control}>
              <option value="">Choose a city</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}, {c.countryCode}
                </option>
              ))}
            </SelectField>
          </label>
          <label className="text-sm font-medium">
            Receiver name
            <input required value={address.name} onChange={(e) => setAddress({ ...address, name: e.target.value })} className={control} />
          </label>
          <label className="text-sm font-medium">
            Phone (+country code)
            <input required inputMode="tel" value={address.phone} onChange={(e) => setAddress({ ...address, phone: e.target.value })} placeholder="+234…" className={control} />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Street address
            <input required value={address.line1} onChange={(e) => setAddress({ ...address, line1: e.target.value })} className={control} />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Address line 2 (optional)
            <input value={address.line2} onChange={(e) => setAddress({ ...address, line2: e.target.value })} className={control} />
          </label>
        </div>
      </fieldset>

      <label className="block text-sm font-medium">
        Anything else we should know? (optional)
        <textarea maxLength={2000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. buy only if under $100, or a coupon code" className="mt-1 w-full rounded-xl border bg-background p-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-4 focus-visible:ring-blue-500/15" />
      </label>
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <button disabled={pending} className="inline-flex h-12 items-center gap-2 rounded-xl bg-blue-700 px-6 text-sm font-bold text-white disabled:opacity-60">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ShoppingBag className="size-4" aria-hidden />} Request a quote
      </button>
      <p className="text-xs text-muted-foreground">Requesting a quote is free. You pay only when you accept it.</p>
    </form>
  );
}
