"use client";

import { useEffect, useState } from "react";
import type { Bill } from "@keepsies/core/bill.ts";
import { getReceipt, messageOf, type Receipt } from "@keepsies/core/chain.ts";

const POLL_MS = 2_000;

interface Look {
  key: string;
  checked: boolean;
  receipt: Receipt | null;
  error: string | null;
}

export function useReceipt({ payee, amount, order }: Bill) {
  const [last, setLast] = useState<Look | null>(null);
  const key = `${payee} ${amount} ${order}`;
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const next = await getReceipt({ payee, amount, order }).then(
        (receipt) => ({ receipt, error: null }),
        (error) => ({ receipt: null, error: messageOf(error) }),
      );
      if (stopped) return;
      setLast((before) => ({ ...next, key, checked: next.error === null || (before?.key === key && before.checked) }));
      if (!next.receipt) timer = setTimeout(look, POLL_MS);
    };
    look();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [key, payee, amount, order]);
  const current = last?.key === key ? last : null;
  return { checked: current?.checked ?? false, receipt: current?.receipt ?? null, error: current?.error ?? null };
}
