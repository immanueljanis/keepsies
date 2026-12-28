"use client";

import { useState, type ReactNode } from "react";
import { repayAll, type Signer } from "@keepsies/core/chain.ts";
import { dollars, units } from "@keepsies/core/money.ts";
import { missingToRepay, type Wallet } from "@keepsies/core/position.ts";
import { Problem } from "@/components/problem";
import { WalletGate } from "@/components/wallet-gate";
import { transactionLink } from "@/lib/explorer";
import { requestTestTokens, useAction, useWallet } from "@/lib/session";

export default function RepayPage() {
  return (
    <main>
      <h1>Repay</h1>
      <WalletGate>{(signer) => <Repay signer={signer} />}</WalletGate>
    </main>
  );
}

function Repay({ signer }: { signer: Signer }) {
  const { wallet, error, refresh } = useWallet(signer.address);
  const { busy, error: failure, run } = useAction();
  const [hash, setHash] = useState<string | null>(null);
  const act = (label: string, action: () => Promise<unknown>) =>
    run(label, async () => {
      await action();
      await refresh();
    });
  const repay = (
    <button type="button" disabled={busy !== null} onClick={() => act("repay", async () => setHash(await repayAll(signer)))}>
      {busy ? "Repaying…" : "Repay everything"}
    </button>
  );
  const getDollars = (
    <button type="button" disabled={busy !== null} onClick={() => act("dollars", () => requestTestTokens(signer.address, "dollars"))}>
      {busy ? "Sending test dollars…" : "Get free test dollars"}
    </button>
  );
  return (
    <>
      <div role="status">
        {hash && (
          <p>
            Repaid. Everything you locked is back.{" "}
            <a href={transactionLink(hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </p>
        )}
      </div>
      {wallet && <Debt wallet={wallet} repay={repay} getDollars={getDollars} />}
      {!wallet && !error && <p>Loading your wallet…</p>}
      <Problem text={failure ?? error} />
      {!wallet && error && !hash && (
        <>
          <p>If you have a loan, you can still repay it.</p>
          {repay}
        </>
      )}
    </>
  );
}

function Debt({ wallet, repay, getDollars }: { wallet: Wallet; repay: ReactNode; getDollars: ReactNode }) {
  const locked = wallet.kept.filter(({ saved }) => saved > 0n);
  const missing = missingToRepay(wallet);
  return (
    <>
      <h2>{wallet.debt > 0n ? `You owe ${dollars(wallet.debt)}` : "You owe nothing"}</h2>
      <p>You have {dollars(wallet.dollars)} in USDC.</p>
      {locked.length > 0 && (
        <>
          <p>This comes back to you:</p>
          <ul>
            {locked.map(({ contract, code, saved, decimals }) => (
              <li key={contract}>
                {units(saved, decimals)} {code}
              </li>
            ))}
          </ul>
          {missing > 0n && <p>You need {dollars(missing)} more to repay.</p>}
          {missing > 0n ? getDollars : repay}
        </>
      )}
    </>
  );
}
