import * as React from "react";
import { Check, Wine } from "lucide-react";
import { useWords } from "@/components/marketing/words";

/** "It's fragile" as a tile with a switch. Underneath it is an ordinary labelled checkbox. */
export function FragileToggle({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  /** Documents and bulk loads can't be marked fragile. */
  disabled: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useWords();
  return (
    <label className="group flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-900/15 bg-white p-2.5 pr-4 transition-[border-color,background-color,box-shadow] duration-300 hover:border-blue-700 has-checked:border-blue-700 has-checked:bg-blue-700/[0.06] has-focus-visible:ring-4 has-focus-visible:ring-blue-500/25 has-disabled:cursor-not-allowed has-disabled:border-slate-900/10 has-disabled:bg-slate-50 sm:w-[340px]">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-900 transition-[background-color,color] duration-300 group-has-checked:bg-blue-700 group-has-checked:text-white group-has-disabled:text-slate-600"
      >
        <Wine
          strokeWidth={1.6}
          className="size-6 origin-bottom transition-[rotate] duration-500 ease-[cubic-bezier(0.34,2.4,0.5,1)] group-has-checked:-rotate-12 motion-reduce:transition-none"
        />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[15px] font-semibold text-slate-900 group-has-disabled:text-slate-600">
          {t("It's fragile")}
        </span>
        <span className="mt-1 block text-[13px] text-slate-600">
          {disabled ? t("Not for documents or bulk") : t("Glass, plates, screens")}
        </span>
      </span>
      <span
        aria-hidden
        className="flex h-8 w-[54px] shrink-0 items-center rounded-full bg-slate-600/75 p-1 transition-colors duration-300 group-has-checked:bg-blue-700 group-has-disabled:bg-slate-400/60"
      >
        <span className="grid size-6 place-items-center rounded-full bg-white shadow-[0_1px_4px_rgb(6_18_46/0.35)] transition-[translate] duration-300 ease-[cubic-bezier(0.3,1.4,0.5,1)] group-has-checked:translate-x-[22px] motion-reduce:transition-none">
          <Check
            strokeWidth={3.5}
            className="size-3.5 scale-0 text-blue-700 transition-[scale] duration-300 group-has-checked:scale-100 motion-reduce:transition-none"
          />
        </span>
      </span>
    </label>
  );
}
