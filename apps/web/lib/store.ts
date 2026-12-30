"use client";

import { useSyncExternalStore } from "react";

const CHANGED = "keepsies:store";
export const subscribe = (notify: () => void) => {
  window.addEventListener(CHANGED, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(CHANGED, notify);
    window.removeEventListener("storage", notify);
  };
};

export function useStored(key: string): string | null {
  return useSyncExternalStore(subscribe, () => localStorage.getItem(key), () => null);
}

export const announce = () => window.dispatchEvent(new Event(CHANGED));

export function store(key: string, value: string | null) {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, value);
  announce();
}

const noSubscription = () => () => {};
export const useReady = () => useSyncExternalStore(noSubscription, () => true, () => false);
