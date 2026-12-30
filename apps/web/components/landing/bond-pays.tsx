"use client";

import { AssetMark } from "@/components/ui/asset-mark";
import { percent, usd } from "@/lib/format";
import { useRates } from "@/lib/rates";
import { SAMPLE } from "@/lib/sample";
import { ASSET_NAMES } from "@/lib/screens";
import { cn } from "@/lib/utils";
import { useMarket } from "./market";
import { Reveal } from "./reveal";

/** What the locked bond pays in a year, next to what the loan costs. Without live rates there is nothing to compare. */
export function BondPays() {
  const { spendShare } = useMarket();
  const { yields, loan } = useRates();
  const locked = SAMPLE.usd / spendShare;
  const bonds = Object.entries(yields)
    .map(([code, share]) => ({ code, share, year: locked * share }))
    .sort((a, b) => b.year - a.year);
  if (!loan || bonds.length === 0) return null;
  const cost = SAMPLE.usd * loan;
  const most = Math.max(cost, bonds[0].year);
  return (
    <section id="bonds" className="mx-auto grid max-w-7xl scroll-mt-4 gap-12 px-5 pb-28 sm:px-8 sm:pb-44 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-20">
      <Reveal>
        <h2 className="step-title text-balance">
          Bonds pay you <span className="text-blue">while you spend.</span>
        </h2>
        <p className="mt-6 max-w-md text-lg font-medium text-text-secondary sm:text-xl">
          Spend ${SAMPLE.usd}, and about ${Math.round(locked)} of bonds stays locked. This is one year of that.
        </p>
      </Reveal>
      <Reveal>
        <dl className="flex flex-col gap-6">
          {bonds.map(({ code, share, year }) => (
            <Bar key={code} mark={<AssetMark code={code} className="size-12" />} label={`${ASSET_NAMES[code]} pays`} note={percent(share)} value={year} most={most} />
          ))}
          <Bar label="The loan costs" note={percent(loan)} value={cost} most={most} cost />
        </dl>
        <p className="mt-8 max-w-xl text-sm text-text-secondary">
          Rates of today from Etherfuse, and from Blend on Stellar mainnet. They change, and a bond can lose value: the Mexican one moves with the peso, the
          Brazilian one with the real.
        </p>
      </Reveal>
    </section>
  );
}

function Bar({ mark, label, note, value, most, cost }: { mark?: React.ReactNode; label: string; note: string; value: number; most: number; cost?: boolean }) {
  return (
    <div className="relative sm:pl-16">
      <dt className="flex items-baseline justify-between gap-3 text-base sm:text-lg">
        {mark && <span className="absolute bottom-0 left-0 hidden sm:block">{mark}</span>}
        <span className="font-medium">{label}</span>
        <span className="text-text-secondary tabular-nums">{note}</span>
      </dt>
      <dd className="mt-2 flex items-center gap-3">
        <span className="block h-9 flex-1">
          <i aria-hidden className={cn("block h-full rounded-lg", cost ? "bg-accent" : "bg-blue")} style={{ width: `${(value / most) * 100}%` }} />
        </span>
        <b className="w-16 shrink-0 text-right text-xl font-medium tracking-tight tabular-nums">{usd(value)}</b>
      </dd>
    </div>
  );
}
