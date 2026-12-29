"use client";

import { shortAddress } from "@keepsies/core/money.ts";
import type { Signer } from "@keepsies/core/chain.ts";
import { HistoryList } from "@/components/history-list";
import { Problem } from "@/components/problem";
import { PANEL, ShopShell } from "@/components/shop/shop-shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useHistory } from "@/lib/history";
import { useSigner } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Balance } from "./balance";

export function Sales() {
  const ready = useReady();
  const signer = useSigner("shop");
  const shop = useShop();
  return (
    <ShopShell shop={shop?.name} back>
      {ready && !signer && (
        <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-6 text-center">
          <h1 className="text-3xl font-medium tracking-tight">No Keepsies wallet here</h1>
          <p className="text-base text-text-secondary">Look for the payments in your own wallet.</p>
          <ButtonLink href="/shop">New bill</ButtonLink>
        </main>
      )}
      {signer && (
        <main className="flex flex-1 flex-col gap-4">
          <h1 className="sr-only">Sales</h1>
          {shop && shop.address !== signer.address && (
            <Notice title={`This is your old Keepsies wallet. New payments go to ${shortAddress(shop.address)}.`} />
          )}
          <div className="grid flex-1 gap-4 lg:grid-cols-2">
            <Balance signer={signer} />
            <Purchases signer={signer} />
          </div>
        </main>
      )}
    </ShopShell>
  );
}

function Purchases({ signer }: { signer: Signer }) {
  const history = useHistory(signer);
  return (
    <section className={cn("bg-surface-raised", PANEL)}>
      <h2 className="text-base text-text-secondary">Purchases</h2>
      <div className="white-page @container mt-4 flex flex-col">
        {history.loaded && history.items.length === 0 && <p className="text-lg font-medium">No purchases yet</p>}
        {history.items.length > 0 && <HistoryList items={history.items} more={history.more} />}
        <Problem text={history.error} />
      </div>
    </section>
  );
}
