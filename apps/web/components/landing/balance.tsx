"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { percent, usd } from "@/lib/format";
import { keepOrSell } from "@/lib/sample";
import { cn } from "@/lib/utils";
import { useMarket } from "./market";
import { PriceRuler } from "./price-ruler";
import { Reveal } from "./reveal";

const BankScene = dynamic(() => import("@/components/three/bank/bank-scene"), { ssr: false });
const SPENT = 5;
const COINS = 12;

/** One coin in the window is one dollar of what you still own. The note is what you spent. */
export function Balance() {
  const market = useMarket();
  const today = market.price.XLM;
  // Whole cents, because one tick on the ruler is one cent.
  const cents = (value: number) => Math.max(1, Math.round(value * 100)) / 100;
  const [lowest, highest] = [cents(today * 0.45), cents(today * 2.25)];
  const [price, setPrice] = useState(cents(today * 1.35));
  const { keep, by, interest } = keepOrSell(SPENT, market, price);
  const kept = SPENT + (keep ? by : -by);

  const inside = Math.min(COINS, Math.round(kept));
  /** Moves the price to where one more or one less coin fits. */
  const pick = (isInside: boolean) => {
    const worth = inside + (isInside ? -1 : 1);
    const next = ((worth + interest) / SPENT) * today;
    setPrice(Math.min(highest, Math.max(lowest, cents(next))));
  };

  return (
    <section
      id="cost"
      className="mx-auto grid min-h-svh max-w-7xl scroll-mt-4 items-center gap-6 px-4 py-28 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-0"
    >
      <Reveal>
        <h2 className="section-title">Keep it or sell it?</h2>
        <label htmlFor="guess" className="mt-10 block text-lg text-text-secondary">
          XLM is ${today.toFixed(3)} today. In 3 months it is
        </label>
        <p className="figure mt-3 text-[6rem] font-medium">${price.toFixed(2)}</p>
        <div className="mt-6">
          <PriceRuler id="guess" min={lowest} max={highest} value={price} onChange={setPrice} />
        </div>
        <p className="mt-5 max-w-md text-sm text-text-secondary">
          For $5 spent, with interest at {percent(market.rate)} a year in our test pool. Below about ${(today * (1 - market.fall)).toFixed(2)} the pool can sell.
        </p>
      </Reveal>

      <div className="min-w-0">
        <div aria-hidden className="h-64 sm:h-136">
          <BankScene total={COINS} inside={inside} onPick={pick} paid={usd(SPENT)} />
        </div>
        <output htmlFor="guess" className="mx-auto grid max-w-xl grid-cols-2 text-center">
          <Side label="Kept the XLM" value={kept} by={by} on={keep} />
          <Side label="Sold the XLM" value={SPENT} by={by} on={!keep} />
        </output>
      </div>
    </section>
  );
}

function Side({ label, value, by, on }: { label: string; value: number; by: number; on: boolean }) {
  return (
    <span className={cn("transition-colors duration-300", on ? "text-blue" : "text-text-secondary")}>
      <span className="block text-base font-medium">{label}</span>
      <b className="figure mt-1.5 block text-6xl font-medium">{usd(value)}</b>
      <span className="mt-1.5 block text-base font-medium">{on ? `Better by ${usd(by)}` : <>&nbsp;</>}</span>
    </span>
  );
}
