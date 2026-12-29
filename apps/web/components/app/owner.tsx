"use client";

import { shortAddress } from "@keepsies/core/money.ts";
import { useSigner } from "@/lib/session";
import { saveShop, useOpenBill, useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { Account } from "./account";
import type { Side } from "./sides";

type Look = Pick<React.ComponentProps<typeof Account>, "compact" | "short">;

/** Who uses this side, with the account menu for a sheet or a small window. Null until there is a wallet or a shop. */
export function useOwner(side: Side): { name: string; menu: (look?: Look) => React.ReactNode } | null {
  const ready = useReady();
  const signer = useSigner("buyer");
  const shop = useShop();
  const bill = useOpenBill();
  if (!ready) return null;
  if (side === "buyer") {
    return signer && { name: shortAddress(signer.address), menu: (look) => <Account side={side} title="Your test wallet" address={signer.address} {...look} /> };
  }
  const [name, address] = shop ? [shop.name, shop.address] : [bill?.shop, bill?.payee];
  if (!name || !address) return null;
  return { name, menu: (look) => <Account side={side} title={name} address={address} onLeave={bill ? undefined : () => saveShop(null)} {...look} /> };
}
