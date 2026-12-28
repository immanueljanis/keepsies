"use client";

import Link from "next/link";
import { shortAddress } from "@keepsies/core/money.ts";
import { HistoryList } from "@/components/history-list";
import { useSigner } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { Balance } from "./balance";

export default function SalesPage() {
  const ready = useReady();
  const signer = useSigner("shop");
  const shop = useShop();
  return (
    <main>
      <h1>Sales</h1>
      {!ready && <p>Loading…</p>}
      {ready && !signer && <p>This shop has no Keepsies wallet. Look for the payments in your own wallet.</p>}
      {signer && (
        <>
          {shop && shop.address !== signer.address && (
            <p>
              This is your old Keepsies wallet. New payments go to {shortAddress(shop.address)}. Look for them in that wallet.
            </p>
          )}
          <Balance signer={signer} />
          <h2>Purchases</h2>
          <HistoryList signer={signer} empty="No purchases yet." />
        </>
      )}
      <p>
        <Link href="/shop">New bill</Link>
      </p>
    </main>
  );
}
