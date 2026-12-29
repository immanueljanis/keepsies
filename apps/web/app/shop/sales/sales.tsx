"use client";

import { shortAddress } from "@keepsies/core/money.ts";
import type { Signer } from "@keepsies/core/chain.ts";
import { HistoryList } from "@/components/history-list";
import { Problem } from "@/components/problem";
import { ShopShell } from "@/components/shop/shop-shell";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useHistory } from "@/lib/history";
import { useSigner } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { Balance } from "./balance";

export function Sales() {
  const ready = useReady();
  const signer = useSigner("shop");
  const shop = useShop();
  if (!ready) return <ShopShell lead={<div aria-hidden className="well h-110 shrink-0 animate-pulse rounded-4xl" />} />;
  if (!signer) {
    return (
      <ShopShell>
        <section className="well flex flex-1 flex-col items-center justify-center gap-5 rounded-4xl px-6 py-10 text-center @3xl:py-20">
          <h1 className="text-3xl font-medium tracking-tight">No Keepsies wallet here</h1>
          <p className="max-w-64 text-base text-text-secondary">Look for the payments in your own wallet.</p>
          <ButtonLink href="/shop">New bill</ButtonLink>
        </section>
      </ShopShell>
    );
  }
  return (
    <ShopShell
      lead={
        <>
          <h1 className="sr-only">Sales</h1>
          {shop && shop.address !== signer.address && (
            <Notice title={`This is your old Keepsies wallet. New payments go to ${shortAddress(shop.address)}.`} />
          )}
          <Balance signer={signer} />
        </>
      }
    >
      <Purchases signer={signer} />
    </ShopShell>
  );
}

function Purchases({ signer }: { signer: Signer }) {
  const history = useHistory(signer);
  return (
    <section className="flex min-w-0 shrink-0 flex-col max-@3xl:mt-4">
      <h2 className="sr-only">Purchases</h2>
      <div className="@container flex flex-col">
        {history.loaded && history.items.length === 0 && <p className="text-lg font-medium">No purchases yet</p>}
        {history.items.length > 0 && <HistoryList items={history.items} more={history.more} />}
        <Problem text={history.error} />
      </div>
    </section>
  );
}
