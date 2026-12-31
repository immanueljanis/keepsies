"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { toNumber } from "@keepsies/core/money.ts";
import type { Sale, Wallet } from "@keepsies/core/position.ts";
import { salesAfter } from "@keepsies/core/protection.ts";
import { units } from "@/lib/format";
import { cn } from "@/lib/utils";

export const soldText = ({ asset, amount }: Sale) => `${units(toNumber(amount, asset.decimals))} ${asset.code}`;

interface Props {
  wallet: Wallet;
  /** How far prices can fall, as shares. */
  steps: number[];
  value: number;
  onChange: (step: number) => void;
}

/** A sale that comes later needs more of the asset, because the price is lower. */
export function LevelPicker({ wallet, steps, value, onChange }: Props) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 px-1 text-base text-text-secondary">When to sell</legend>
      <div className="flex flex-col gap-2">
        {steps.map((step) => {
          const on = step === value;
          return (
            <label
              key={step}
              className={cn(
                "relative flex min-h-17 cursor-pointer items-center gap-3 rounded-3xl bg-surface-raised px-4 py-3 ring-2 ring-inset transition duration-200 ease-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                on ? "ring-accent" : "ring-transparent",
              )}
            >
              <input type="radio" name={name} checked={on} onChange={() => onChange(step)} className="absolute opacity-0" />
              <span className="flex-1 text-sm text-text-secondary">
                <b className="block text-base font-medium text-text-primary">Prices fall {Math.round(step * 100)}%</b>
                Sells about {salesAfter(wallet, step).map(soldText).join(" and ")}
              </span>
              <span
                aria-hidden
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset transition duration-200",
                  on ? "bg-accent text-accent-fg ring-accent" : "ring-border-strong",
                )}
              >
                {on && <Check className="size-4 animate-pop" strokeWidth={2.5} />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
