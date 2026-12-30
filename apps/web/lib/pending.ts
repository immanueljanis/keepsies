"use client";

import { useMemo } from "react";
import type { CashOut } from "@keepsies/core/cashout.ts";
import { store, useStored } from "./store.ts";

/** Each wallet has its own, so that another wallet never pays for it. */
const keyOf = (address: string) => `keepsies.cash-out.${address}`;

export function usePendingCashOut(address: string): CashOut | null {
  const text = useStored(keyOf(address));
  return useMemo(() => (text ? (JSON.parse(text) as CashOut) : null), [text]);
}

export const setPendingCashOut = (address: string, cashOut: CashOut | null) => store(keyOf(address), cashOut && JSON.stringify(cashOut));
