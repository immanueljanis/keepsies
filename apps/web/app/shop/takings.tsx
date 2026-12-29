"use client";

import { ArrowUpRight } from "lucide-react";
import type { Signer } from "@keepsies/core/chain.ts";
import { shortAddress, toNumber } from "@keepsies/core/money.ts";
import { HistoryList } from "@/components/history-list";
import { Problem } from "@/components/problem";
import { ButtonLink } from "@/components/ui/button";
import { Usd } from "@/components/ui/money";
import { accountLink } from "@/lib/explorer";
import { useHistory } from "@/lib/history";
import { useDollars, useSigner } from "@/lib/session";

const LATEST = 5;

/** What the shop has taken. Only a wallet made here can be read from here. */
export function Takings({ name, payee }: { name: string; payee: string }) {
  const signer = useSigner("shop");
  return (
    <section className="flex min-w-0 shrink-0 flex-col max-@3xl:mt-4">
      <h2 className="mb-4 flex min-h-11 items-center text-2xl font-medium tracking-tighter"><span className="truncate">{name}</span></h2>
      {signer?.address === payee ? (
        <Wallet signer={signer} />
      ) : (
        <>
          <p className="text-base text-text-secondary">Paid straight to your wallet</p>
          <p className="mt-3 text-3xl font-medium tracking-tight">{shortAddress(payee)}</p>
          <p className="mt-3 text-base text-text-secondary">Check the payments in that wallet.</p>
          <div className="mt-8 flex flex-col gap-2">
            <ButtonLink href={accountLink(payee)} target="_blank" rel="noreferrer" variant="secondary">
              See it on Stellar
              <ArrowUpRight aria-hidden />
            </ButtonLink>
            {signer && (
              <ButtonLink href="/shop/sales" variant="secondary">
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
      <p className="text-base text-text-secondary">Your balance</p>
      <p className="mt-3">{balance === null ? <span className="figure figure-md">…</span> : <Usd value={toNumber(balance)} className="figure-md" />}</p>
      <ButtonLink href="/shop/sales" variant="secondary" size="sm" className="mt-6">
        Sales and withdraw
      </ButtonLink>
      <div className="@container mt-7">
        {history.loaded && history.items.length === 0 && <p className="text-base text-text-secondary">No sales yet</p>}
        {history.items.length > 0 && <HistoryList items={history.items.slice(0, LATEST)} />}
        <Problem text={error ?? history.error} />
      </div>
    </>
  );
}
