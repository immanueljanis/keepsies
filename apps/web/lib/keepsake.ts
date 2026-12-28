"use client";

import { useMemo } from "react";
import { store, useStored } from "./store.ts";

const KEY = "keepsies.paid";
const MOST = 50;

export interface Keepsake {
  title: string;
  kept: string;
  amount: string;
  locked: string;
  price: string;
  decimals: number;
  hash: string;
  at: number;
}

export function useKeepsakes(): Keepsake[] {
  const text = useStored(KEY);
  return useMemo(() => (text ? (JSON.parse(text) as Keepsake[]) : []), [text]);
}

export function addKeepsake(keepsake: Keepsake) {
  const earlier = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Keepsake[];
  store(KEY, JSON.stringify([keepsake, ...earlier].slice(0, MOST)));
}
