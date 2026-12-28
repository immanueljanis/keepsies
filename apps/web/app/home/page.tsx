"use client";

import Link from "next/link";
import type { Signer } from "@keepsies/core/chain.ts";
import { TOKENS } from "@keepsies/core/config.ts";
import { dollars, units } from "@keepsies/core/money.ts";
import { safety, spendable, valueOf, type Wallet } from "@keepsies/core/position.ts";
import { Problem } from "@/components/problem";
import { WalletGate } from "@/components/wallet-gate";
import { transactionLink } from "@/lib/explorer";
import { useKeepsakes } from "@/lib/keepsake";
import { requestTestTokens, useAction, useWallet } from "@/lib/session";
import { OpenLink } from "./open-link";

const LATEST = 3;
const TEST_BONDS: string[] = [TOKENS.CETES.contract, TOKENS.TESOURO.contract];
const SAFETY = { safe: "Safe", watch: "Keep an eye on it", risk: "At risk. Repay soon" };

export default function HomePage() {
  return (
    <main>
      <h1>Home</h1>
      <WalletGate>{(signer) => <Overview signer={signer} />}</WalletGate>
    </main>
  );
}

function Overview({ signer }: { signer: Signer }) {
  const { wallet, error, refresh } = useWallet(signer.address);
  const { busy, error: failure, run } = useAction();
  if (!wallet) return error ? <Problem text={error} /> : <p>Loading your wallet…</p>;
  const getBonds = () =>
    run("bonds", async () => {
      await requestTestTokens(signer.address, "bonds");
      await refresh();
    });
  return (
    <>
      <Problem text={error} />
      <h2>You can spend {dollars(spendable(wallet))}</h2>
      <OpenLink />
      <Owed wallet={wallet} />
      <Kept wallet={wallet} />
      {wallet.kept.some(({ contract, free, saved }) => TEST_BONDS.includes(contract) && free + saved === 0n) && (
        <button type="button" disabled={busy !== null} onClick={getBonds}>
          {busy ? "Sending test bonds…" : "Get free test bonds"}
        </button>
      )}
      <Problem text={failure} />
      <Latest />
    </>
  );
}

function Owed({ wallet }: { wallet: Wallet }) {
  if (wallet.debt === 0n) return <p>You owe nothing.</p>;
  const { level, fall } = safety(wallet);
  return (
    <section>
      <h2>You owe {dollars(wallet.debt)}</h2>
      <p>
        {SAFETY[level]}. Prices can fall {Math.floor(fall * 100)}% before the pool can sell what you locked.
      </p>
      <p>
        <Link href="/repay">Repay</Link>
      </p>
    </section>
  );
}

function Kept({ wallet }: { wallet: Wallet }) {
  return (
    <section>
      <h2>What you keep</h2>
      <ul>
        {wallet.kept.map((asset) => (
          <li key={asset.contract}>
            {asset.code}: {units(asset.free, asset.decimals)} free, {units(asset.saved, asset.decimals)} locked, worth{" "}
            {dollars(valueOf(asset, asset.free + asset.saved))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Latest() {
  const keepsakes = useKeepsakes().slice(0, LATEST);
  if (keepsakes.length === 0) return null;
  return (
    <section>
      <h2>Latest Keepsies</h2>
      <ul>
        {keepsakes.map(({ hash, title, amount, kept }) => (
          <li key={hash}>
            {title}: {dollars(BigInt(amount))}, kept {kept}.{" "}
            <a href={transactionLink(hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
