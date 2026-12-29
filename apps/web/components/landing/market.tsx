"use client";

import { createContext, useContext } from "react";
import type { Market } from "@/lib/sample";

const MarketContext = createContext<Market | null>(null);

export const MarketProvider = MarketContext.Provider;

export function useMarket(): Market {
  const market = useContext(MarketContext);
  if (!market) throw new Error("useMarket needs a MarketProvider.");
  return market;
}
