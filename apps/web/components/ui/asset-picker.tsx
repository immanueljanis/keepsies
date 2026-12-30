"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { percent, units, usd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AssetMark } from "./asset-mark";

export interface AssetChoice {
  id: string;
  code: string;
  locks: number;
  value: number;
  enough: boolean;
  /** What a bond pays in a year, as a share. */
  pays?: number;
}

interface Props {
  choices: AssetChoice[];
  value: string | undefined;
  onChange?: (id: string) => void;
}

export function AssetPicker({ choices, value, onChange }: Props) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 px-1 text-base text-text-secondary">What to keep</legend>
      <div className="flex flex-col gap-2">
        {choices.map(({ id, code, locks, value: worth, enough, pays }) => {
          const on = value === id && enough;
          return (
            <label
              key={id}
              className={cn(
                "relative flex min-h-19 items-center gap-3 rounded-3xl bg-surface-raised px-4 py-3 ring-2 ring-inset transition duration-200 ease-soft",
                on ? "ring-accent" : "ring-transparent",
                enough ? "cursor-pointer" : "opacity-60",
              )}
            >
              <input type="radio" name={name} checked={on} disabled={!enough} onChange={() => onChange?.(id)} className="absolute opacity-0" />
              <AssetMark code={code} />
              <span className="flex-1 text-sm text-text-secondary">
                <b className="block text-base font-medium text-text-primary">{code}</b>
                {enough ? "Locks" : "Needs"} {units(locks)}
                {pays && <span className="text-status-positive">, pays {percent(pays)}</span>}
              </span>
              <span className="text-base font-medium">{usd(worth)}</span>
              <span
                aria-hidden
                className={cn(
                  "flex size-6 items-center justify-center rounded-full ring-1 ring-inset transition duration-200",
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
