"use client";

import { useState } from "react";
import type { HistoryItem } from "@keepsies/core/history.ts";
import { toNumber } from "@keepsies/core/money.ts";
import { keepingWinsBy, unsold } from "@keepsies/core/position.ts";
import { Explain } from "@/components/ui/explain";
import { Qty } from "@/components/ui/money";
import { cost, usd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { titleOf } from "@/components/history-row";

const YEARS = 0.25;

/** Compares keeping with having sold on the day, at a price you guess. */
export function WhatIf({ item, kept, interest }: { item: HistoryItem; kept: NonNullable<HistoryItem["kept"]>; interest: number }) {
  const amount = toNumber(BigInt(item.amount));
  const then = toNumber(BigInt(kept.price));
  const saved = toNumber(unsold(BigInt(item.amount), BigInt(kept.price), kept.decimals), kept.decimals);
  const [times, setTimes] = useState(1.4);
  const later = then * times;
  const by = keepingWinsBy(amount, then, later, interest, YEARS);

  return (
    <section className="well lead-fill rounded-3xl p-4 pt-6 text-center @3xl:p-6">
      <p className="text-base text-text-secondary">
        {titleOf(item)}, {usd(amount)}
      </p>
      <p className="mt-3">
        <Qty value={saved} unit={`${kept.code} not sold`} className="figure-sm" />
      </p>
      <div className="mt-5 rounded-3xl bg-surface-raised px-4 pt-4">
        <label htmlFor="price" className="text-base text-text-secondary">
          If {kept.code} goes from ${then.toFixed(3)} to <b className="font-medium text-text-primary">${later.toFixed(3)}</b>
        </label>
        <input
          id="price"
          type="range"
          min={0.5}
          max={2}
          step={0.05}
          value={times}
          onChange={(event) => setTimes(Number(event.target.value))}
          className="block h-11 w-full accent-accent"
        />
        <output htmlFor="price" className={cn("block text-xl font-medium tracking-tight", by >= 0 && "text-status-positive")}>
          {by >= 0 ? "Keeping" : "Selling"} wins by {usd(Math.abs(by))}
        </output>
        <Explain label="Your guess, in 3 months">Counts {cost(amount * interest * YEARS)} of interest at the rate of today. It is not a forecast.</Explain>
      </div>
    </section>
  );
}
