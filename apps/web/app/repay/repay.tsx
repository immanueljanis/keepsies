"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShieldCheck } from "lucide-react";
import { getWallet, repayAll, type Signer } from "@keepsies/core/chain.ts";
import { MOST_PER_SALE } from "@keepsies/core/config.ts";
import { dollars, toNumber } from "@keepsies/core/money.ts";
import { missingToRepay, safety, saleFor, type Sale, type Wallet } from "@keepsies/core/position.ts";
import { acceptSale, type SaleOffer } from "@keepsies/core/sale.ts";
import type { AssetRow } from "@/components/app/home-view";
import { Loading } from "@/components/app/loading";
import { StateCard } from "@/components/app/state-card";
import { TopBar } from "@/components/app/top-bar";
import { Problem } from "@/components/problem";
import { TransactionLink } from "@/components/transaction-link";
import { AssetMark } from "@/components/ui/asset-mark";
import { Button, ButtonLink } from "@/components/ui/button";
import { Done } from "@/components/ui/done";
import { Explain } from "@/components/ui/explain";
import { LeadCard } from "@/components/ui/lead-card";
import { Usd } from "@/components/ui/money";
import { Rows } from "@/components/ui/rows";
import { Screen } from "@/components/ui/screen";
import { WalletGate } from "@/components/wallet-gate";
import { callApi, postJson } from "@/lib/api";
import { percent, units } from "@/lib/format";
import { assetRows } from "@/lib/screens";
import { requestTestTokens, useAction, useWallet } from "@/lib/session";
import { cn } from "@/lib/utils";

interface Repaid {
  hash: string;
  /** Unknown when the wallet could not be read before repaying. */
  before: Wallet | null;
  sales: Sale[];
  /** After a sale the rest comes back in a second transaction, which can fail on its own. */
  stillLocked: boolean;
}

const header = <TopBar title="Repay" />;
const amountOf = ({ asset, amount }: Sale) => toNumber(amount, asset.decimals);
const soldText = (sale: Sale) => `${units(amountOf(sale))} ${sale.asset.code}`;

/** What is locked, without the part that is sold to repay. */
function lockedIn(wallet: Wallet | null, sales: Sale[] = []): AssetRow[] {
  const sold = new Map(sales.map((sale) => [sale.asset.contract, amountOf(sale)]));
  return wallet ? assetRows(wallet).map((row) => ({ ...row, locked: row.locked - (sold.get(row.id) ?? 0) })).filter(({ locked }) => locked > 0) : [];
}

async function unlockRest(signer: Signer): Promise<void> {
  const { kept } = await getWallet(signer.address);
  if (kept.some(({ saved }) => saved > 0n)) await repayAll(signer);
}

function noteOf({ before, sales, stillLocked }: Repaid): string {
  if (stillLocked) return "The rest is still locked. Unlock it now.";
  if (sales.length === 0) return before?.debt === 0n ? "It is back in your wallet." : "Everything you locked is back.";
  return lockedIn(before, sales).length > 0 ? "The rest is back in your wallet." : "Everything you locked was sold.";
}

export function Repay() {
  return <WalletGate header={header}>{(signer) => <RepayWith signer={signer} />}</WalletGate>;
}

function RepayWith({ signer }: { signer: Signer }) {
  const { wallet, error, refresh } = useWallet(signer.address);
  const { busy, error: failure, run } = useAction();
  const [repaid, setRepaid] = useState<Repaid | null>(null);

  if (repaid) return <Success {...repaid} onUnlock={() => setRepaid(null)} />;
  if (!wallet && !error) return <Loading header={header} label="Loading your wallet" />;

  const repay = () =>
    run("repay", async () => {
      setRepaid({ hash: await repayAll(signer), before: wallet, sales: [], stillLocked: false });
      await refresh();
    });
  const sell = (from: Wallet, sales: Sale[]) =>
    run("sell", async () => {
      const offer = await callApi<SaleOffer>("/api/sales", postJson({ address: signer.address }), "Nobody could buy this right now. Try again.");
      const hash = await acceptSale(signer, from, offer);
      const stillLocked = await unlockRest(signer).then(() => false, () => true);
      const sold = sales.map((sale, i) => ({ ...sale, amount: BigInt(offer.sells[i].amount) }));
      setRepaid({ hash, before: from, sales: sold, stillLocked });
      await refresh();
    });
  const getDollars = () =>
    run("dollars", async () => {
      await requestTestTokens(signer.address, "dollars");
      await refresh();
    });
  const locked = lockedIn(wallet);
  const missing = wallet ? missingToRepay(wallet) : 0n;
  const nothing = wallet !== null && locked.length === 0;
  const sales = wallet && missing > 0n && wallet.debt <= MOST_PER_SALE ? saleFor(wallet) : null;
  const unlocking = wallet?.debt === 0n;

  return (
    <Screen
      header={header}
      lead={
        wallet ? (
          <LeadCard className="py-10">
            <h2 className="text-base text-text-secondary @3xl:text-lg">You owe</h2>
            <p className="mt-3 @3xl:mt-auto">
              <Usd value={toNumber(wallet.debt)} className="figure-lg @3xl:text-8xl" />
            </p>
          </LeadCard>
        ) : (
          <p className="well lead-fill rounded-3xl px-6 py-10 text-center text-lg font-medium">If you have a loan, you can still repay it.</p>
        )
      }
      footer={
        nothing ? (
          <ButtonLink href="/home" block>
            Back home
          </ButtonLink>
        ) : missing > 0n ? (
          <>
            {wallet && sales && (
              <Button block busy={busy === "sell" && "Selling and repaying"} disabled={busy !== null} onClick={() => sell(wallet, sales)}>
                Repay with {sales.length === 1 ? soldText(sales[0]) : "what you locked"}
              </Button>
            )}
            <Button variant={sales ? "secondary" : "primary"} block busy={busy === "dollars" && "Sending test dollars"} disabled={busy !== null} onClick={getDollars}>
              Get free test dollars
            </Button>
          </>
        ) : (
          <Button block busy={busy && (unlocking ? "Unlocking the rest" : "Repaying")} onClick={repay}>
            {unlocking ? "Unlock everything" : "Repay everything"}
          </Button>
        )
      }
    >
      {nothing && <StateCard icon={<Check />} title="Nothing to repay" note="Nothing of yours is locked." />}
      {wallet && !nothing && <Terms wallet={wallet} sales={sales ?? []} missing={missing} />}
      <Problem text={failure ?? error} />
    </Screen>
  );
}

function Success({ onUnlock, ...repaid }: Repaid & { onUnlock: () => void }) {
  const { hash, before, sales, stillLocked } = repaid;
  return (
    <Done
      title={before?.debt === 0n ? "Unlocked" : stillLocked || lockedIn(before, sales).length === 0 ? "Repaid" : "Repaid and unlocked"}
      figure={before && before.debt > 0n ? <Usd value={toNumber(before.debt)} className="figure-lg" /> : null}
      note={noteOf(repaid)}
      rows={[
        ...sales.map((sale) => ({ label: `Sold ${sale.asset.code}`, value: soldText(sale) })),
        ...lockedIn(before, sales).map(({ code, locked }) => ({ label: `${stillLocked ? "Locked" : "Unlocked"} ${code}`, value: `${units(locked)} ${code}`, good: !stillLocked })),
      ]}
      footer={
        <>
          <TransactionLink hash={hash} className="self-center" />
          {stillLocked ? (
            <Button block onClick={onUnlock}>
              Unlock the rest
            </Button>
          ) : (
            <ButtonLink href="/home" block>
              Done
            </ButtonLink>
          )}
        </>
      }
    />
  );
}

function Terms({ wallet, sales, missing }: { wallet: Wallet; sales: Sale[]; missing: bigint }) {
  const locked = lockedIn(wallet, sales);
  const { level, percent: share, fall } = safety(wallet);
  return (
    <>
      <div className="rounded-3xl bg-surface-raised">
        <Rows
          rows={[
            { label: "Your dollars", value: dollars(wallet.dollars) },
            ...(missing > 0n ? [{ label: "Still needed", value: dollars(missing) }] : []),
            ...(wallet.debt > 0n ? [{ label: "Interest now", value: `${percent(wallet.interest)} a year` }] : []),
          ]}
        />
      </div>
      {locked.length + sales.length > 0 && (
        <section className="rounded-3xl bg-surface-raised p-4">
          <h2 className="sr-only">What happens to your assets</h2>
          <ul className="flex flex-col gap-3">
            {sales.map((sale) => (
              <li key={sale.asset.contract} className="flex items-center gap-3 text-base">
                <AssetMark code={sale.asset.code} />
                <span className="flex-1 text-text-secondary">You sell</span>
                <b className="font-medium">{soldText(sale)}</b>
              </li>
            ))}
            {locked.map(({ id, code, locked: amount }) => (
              <li key={id} className="flex items-center gap-3 text-base">
                <AssetMark code={code} />
                <span className="flex-1 text-text-secondary">You unlock</span>
                <b className="font-medium">
                  {units(amount)} {code}
                </b>
              </li>
            ))}
          </ul>
          {wallet.debt > 0n && (
            <>
              <div aria-hidden className="mt-5 h-2.5 rounded-full bg-surface-sunken">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-300 ease-soft", level === "safe" ? "bg-status-positive" : "bg-status-warning")}
                  style={{ width: `${Math.min(share, 100)}%` }}
                />
              </div>
              <p className="mt-3 text-sm text-text-secondary">
                You owe {share}% of the locked value. Prices can fall {Math.floor(fall * 100)}% before the pool can sell it.
              </p>
              <Link href="/protect" className="-mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-blue">
                <ShieldCheck aria-hidden className="size-4" />
                Auto-protect
              </Link>
            </>
          )}
        </section>
      )}
      {sales.length > 0 && (
        <Explain label="Sold at the current price">
          The price comes from Stellar mainnet. On testnet our own test wallet buys it. If the price moves, you sell at most 2% more. With dollars you sell nothing.
        </Explain>
      )}
    </>
  );
}
