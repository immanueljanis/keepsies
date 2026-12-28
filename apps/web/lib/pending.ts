"use client";

import { useMemo } from "react";
import type { CashOut } from "@keepsies/core/cashout.ts";
import { store, useStored } from "./store.ts";

const KEY = "keepsies.cash-out";

export function usePendingCashOut(): CashOut | null {
  const text = useStored(KEY);
  return useMemo(() => (text ? (JSON.parse(text) as CashOut) : null), [text]);
}

export const setPendingCashOut = (cashOut: CashOut | null) => store(KEY, cashOut && JSON.stringify(cashOut));
