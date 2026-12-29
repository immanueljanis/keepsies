"use client";

import { useState } from "react";
import { units, usd } from "@/lib/format";
import { CardRibbons } from "@/components/ui/ribbons";
import { Usd } from "@/components/ui/money";

const START = 25;
const PARTS = 32;

interface Props {
  code: string;
  total: number;
  /** The highest price this wallet can pay. */
  most: number;
  lockOf: (price: number) => number;
}

/** Fills a Home without payments: pick a price and see what it would lock. Nothing is sent. */
export function TryPay({ code, total, most, lockOf }: Props) {
  const [picked, setPicked] = useState(START);
  const max = Math.floor(most);
  if (max < 1) return null;
  const price = Math.min(picked, max);
  const lock = lockOf(price);
  const filled = (lock / total) * PARTS;
  return (
    <section className="come-in relative isolate flex shrink-0 flex-col gap-7 overflow-hidden rounded-4xl p-5 text-accent-fg @3xl:flex-1 @3xl:justify-between @3xl:p-8">
      <div aria-hidden className="card-sky absolute inset-0 -z-1">
        <CardRibbons className="[&_g]:[stroke:none]" />
      </div>
      <div>
        <label htmlFor="try-price" className="text-base text-accent-fg/85">
          Try a price
        </label>
        <Usd value={price} className="mt-2 block text-7xl font-medium [&_span]:text-accent-fg" />
      </div>
      <div>
        <div aria-hidden className="flex h-14 gap-1 @3xl:h-20 @3xl:gap-1.5">
          {Array.from({ length: PARTS }, (_, i) => (
            <span key={i} className="relative flex-1 overflow-hidden rounded-full bg-accent-fg/20">
              <span
                className="absolute inset-0 origin-bottom animate-fill bg-accent-fg transition-transform duration-300 ease-soft"
                style={{ transform: `scaleY(${Math.min(1, Math.max(0, filled - i))})`, animationDelay: `${300 + i * 40}ms` }}
              />
            </span>
          ))}
        </div>
        <input
          id="try-price"
          type="range"
          min={1}
          max={max}
          value={price}
          aria-valuetext={`${usd(price)} locks ${units(lock)} ${code}`}
          onChange={(event) => setPicked(Number(event.target.value))}
          className="mt-3 block h-11 w-full accent-accent-fg focus-visible:outline-accent-fg"
        />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <Fact label="Shop gets" value={usd(price)} />
        <Fact label="You lock" value={`${units(lock)} ${code}`} />
        <Fact label="You sell" value={`0 ${code}`} />
      </dl>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-accent-fg/85">{label}</dt>
      <dd className="mt-0.5 text-lg font-medium tracking-tight tabular-nums @3xl:text-2xl">{value}</dd>
    </div>
  );
}
