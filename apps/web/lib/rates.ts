"use client";

import { useEffect, useState } from "react";
import type { Rates } from "@keepsies/core/rates.ts";
import { shared } from "@keepsies/core/shared.ts";

const EVERY_MS = 5 * 60_000;
const WAIT_MS = 20_000;
/** A page can stay open for days. Without new rates, the old ones must not price a bill. */
const LAST_MS = 60 * 60_000;
const NONE: Rates = { fiat: {}, yields: {}, loan: null };

async function ask(): Promise<Rates> {
  const response = await fetch("/api/rates", { signal: AbortSignal.timeout(WAIT_MS) });
  if (!response.ok) throw new Error("There are no rates right now.");
  return response.json();
}

/** Exchange rates and bond yields. Every screen also works without them, so a failure shows nothing. */
export function useRates(): Rates {
  const [rates, setRates] = useState(NONE);
  useEffect(() => {
    let stopped = false;
    let last = 0;
    const load = () =>
      shared("rates", ask).then(
        (found) => {
          last = Date.now();
          if (!stopped) setRates(found);
        },
        () => {
          if (!stopped && Date.now() - last > LAST_MS) setRates(NONE);
        },
      );
    void load();
    const timer = setInterval(load, EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);
  return rates;
}
