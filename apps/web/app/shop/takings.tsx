"use client";

import { ArrowUpRight } from "lucide-react";
import type { Signer } from "@keepsies/core/chain.ts";
import { shortAddress, toNumber } from "@keepsies/core/money.ts";
import { HistoryList } from "@/components/history-list";
import { Problem } from "@/components/problem";
import { PANEL } from "@/components/shop/shop-shell";
import { ButtonLink } from "@/components/ui/button";
import { Usd } from "@/components/ui/money";
import { accountLink } from "@/lib/explorer";
import { useHistory } from "@/lib/history";
import { useDollars, useSigner } from "@/lib/session";
import { cn } from "@/lib/utils";

const LATEST = 5;

/** What the shop has taken. Only a wallet made here can be read from here. */
export function Takings({ payee }: { payee: string }) {
  const signer = useSigner("shop");
  return (
    <section className={cn("bg-surface-raised", PANEL)}>
      {signer?.address === payee ? (
        <Wallet signer={signer} />
      ) : (
        <>
          <h2 className="text-base text-text-secondary">Paid straight to your wallet</h2>
          <p className="mt-3 text-3xl font-medium tracking-tight">{shortAddress(payee)}</p>
          <p className="mt-3 text-base text-text-secondary">Check the payments in that wallet.</p>
          <div className="mt-8 flex flex-col gap-2">
            <ButtonLink href={accountLink(payee)} target="_blank" rel="noreferrer" variant="soft">
              See it on Stellar
              <ArrowUpRight aria-hidden />
            </ButtonLink>
            {signer && (
              <ButtonLink href="/shop/sales" variant="soft">
                Your old Keepsies wallet
              </ButtonLink>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function Wallet({ signer }: { signer: Signer }) {
  const { balance, error } = useDollars(signer.address);
  const history = useHistory(signer);
  return (
    <>
      <h2 className="text-base text-text-secondary">Your balance</h2>
      <p className="mt-3">{balance === null ? <span className="figure figure-md">…</span> : <Usd value={toNumber(balance)} className="figure-md" />}</p>
      <ButtonLink href="/shop/sales" variant="soft" size="sm" className="mt-6">
        Sales and withdraw
      </ButtonLink>
      <div className="white-page @container mt-7">
        {history.loaded && history.items.length === 0 && <p className="text-base text-text-secondary">No sales yet</p>}
        {history.items.length > 0 && <HistoryList items={history.items.slice(0, LATEST)} />}
        <Problem text={error ?? history.error} />
      </div>
    </>
  );
}
