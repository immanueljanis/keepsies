"use client";

import { LogOut, PencilLine } from "lucide-react";
import { shortAddress } from "@keepsies/core/money.ts";
import { GoogleMark } from "@/components/ui/google-mark";
import { askGoogle, PRIVY_APP_ID, signOutGoogle, useGoogle } from "@/lib/google";
import { useSigner } from "@/lib/session";
import { saveShop, useOpenBill, useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { Account } from "./account";
import type { Side } from "./sides";

const signOut = { label: "Sign out", icon: <LogOut aria-hidden />, run: signOutGoogle };
const googleInstead = { label: "Continue with Google", icon: <GoogleMark />, run: askGoogle };
const testWalletStep = PRIVY_APP_ID ? googleInstead : undefined;

type Look = Pick<React.ComponentProps<typeof Account>, "compact" | "short">;

/** Who uses this side, with the account menu for a sheet or a small window. Null until there is a wallet or a shop. */
export function useOwner(side: Side): { name: string; menu: (look?: Look) => React.ReactNode } | null {
  const ready = useReady();
  const signer = useSigner("buyer");
  const google = useGoogle();
  const shop = useShop();
  const bill = useOpenBill();
  if (!ready) return null;
  if (side === "buyer") {
    const [title, step] = google.address ? ["Your wallet", signOut] : ["Your test wallet", testWalletStep];
    return signer && { name: shortAddress(signer.address), menu: (look) => <Account side={side} title={title} address={signer.address} step={step} {...look} /> };
  }
  const [name, address] = shop ? [shop.name, shop.address] : [bill?.shop, bill?.payee];
  if (!name || !address) return null;
  return { name, menu: (look) => <Account side={side} title={name} address={address} step={bill ? undefined : { label: "Change shop", icon: <PencilLine aria-hidden />, run: () => saveShop(null) }} {...look} /> };
}
