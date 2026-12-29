"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { repayAll, type Signer } from "@keepsies/core/chain.ts";
import { dollars, toNumber } from "@keepsies/core/money.ts";
import { missingToRepay, safety, type Wallet } from "@keepsies/core/position.ts";
import type { AssetRow } from "@/components/app/home-view";
import { Loading } from "@/components/app/loading";
import { StateCard } from "@/components/app/state-card";
import { TopBar } from "@/components/app/top-bar";
import { Problem } from "@/components/problem";
import { TransactionLink } from "@/components/transaction-link";
import { AssetMark } from "@/components/ui/asset-mark";
import { Button, ButtonLink } from "@/components/ui/button";
import { Done } from "@/components/ui/done";
import { LeadCard } from "@/components/ui/lead-card";
import { Usd } from "@/components/ui/money";
import { Rows } from "@/components/ui/rows";
import { Screen } from "@/components/ui/screen";
import { WalletGate } from "@/components/wallet-gate";
import { percent, units } from "@/lib/format";
import { assetRows } from "@/lib/screens";
import { requestTestTokens, useAction, useWallet } from "@/lib/session";
import { cn } from "@/lib/utils";

interface Repaid {
  hash: string;
  /** Unknown when the wallet could not be read before repaying. */
  before: Wallet | null;
}

const header = <TopBar title="Repay" />;
const lockedIn = (wallet: Wallet | null) => (wallet ? assetRows(wallet).filter(({ locked }) => locked > 0) : []);

export function Repay() {
  return <WalletGate header={header}>{(signer) => <RepayWith signer={signer} />}</WalletGate>;
}

function RepayWith({ signer }: { signer: Signer }) {
  const { wallet, error, refresh } = useWallet(signer.address);
  const { busy, error: failure, run } = useAction();
  const [repaid, setRepaid] = useState<Repaid | null>(null);

  if (repaid) return <Success {...repaid} />;
  if (!wallet && !error) return <Loading header={header} label="Loading your wallet" />;

  const repay = () =>
    run("repay", async () => {
      setRepaid({ hash: await repayAll(signer), before: wallet });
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
          <Button block busy={busy && "Sending test dollars"} onClick={getDollars}>
            Get free test dollars
          </Button>
        ) : (
          <Button block busy={busy && "Repaying"} onClick={repay}>
            Repay everything
          </Button>
        )
      }
    >
      {nothing && <StateCard icon={<Check />} title="Nothing to repay" note="Nothing of yours is locked." />}
      {wallet && !nothing && <Terms wallet={wallet} locked={locked} missing={missing} />}
      <Problem text={failure ?? error} />
    </Screen>
  );
}

function Success({ hash, before }: Repaid) {
  return (
    <Done
      title="Repaid and unlocked"
      figure={before ? <Usd value={toNumber(before.debt)} className="figure-lg" /> : null}
      note="Everything you locked is back."
      rows={lockedIn(before).map(({ code, locked }) => ({ label: "Unlocked", value: `${units(locked)} ${code}`, good: true }))}
      footer={
        <>
          <TransactionLink hash={hash} className="self-center" />
          <ButtonLink href="/home" block>
            Done
          </ButtonLink>
        </>
      }
    />
  );
}

function Terms({ wallet, locked, missing }: { wallet: Wallet; locked: AssetRow[]; missing: bigint }) {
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
      {locked.length > 0 && (
        <section className="rounded-3xl bg-surface-raised p-4">
          <h2 className="sr-only">You unlock</h2>
          <ul className="flex flex-col gap-3">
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
            </>
          )}
        </section>
      )}
    </>
  );
}
