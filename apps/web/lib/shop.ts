"use client";

import { useMemo } from "react";
import { billFromLink, billLink, type NamedBill } from "@keepsies/core/bill.ts";
import { store, useStored } from "./store.ts";

const SHOP_KEY = "keepsies.shop";
const BILL_KEY = "keepsies.shop-bill";

export interface Shop {
  name: string;
  address: string;
}

export function useShop(): Shop | null {
  const text = useStored(SHOP_KEY);
  return useMemo(() => (text ? (JSON.parse(text) as Shop) : null), [text]);
}

export const saveShop = (shop: Shop | null) => store(SHOP_KEY, shop && JSON.stringify(shop));

export function useOpenBill(): NamedBill | null {
  const link = useStored(BILL_KEY);
  return useMemo(() => (link ? billFromLink(link) : null), [link]);
}

export const saveOpenBill = (bill: NamedBill | null) => store(BILL_KEY, bill && billLink("", bill));
