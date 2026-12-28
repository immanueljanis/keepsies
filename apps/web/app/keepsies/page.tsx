"use client";

import Link from "next/link";
import type { Signer } from "@keepsies/core/chain.ts";
import { HistoryLine } from "@/components/history-line";
import { Problem } from "@/components/problem";
import { WalletGate } from "@/components/wallet-gate";
import { useHistory } from "@/lib/history";
import { useAction } from "@/lib/session";

export default function KeepsiesPage() {
  return (
    <main>
      <h1>Keepsies</h1>
      <WalletGate>{(signer) => <History signer={signer} />}</WalletGate>
      <p>
        <Link href="/home">Home</Link>
      </p>
    </main>
  );
}

function History({ signer }: { signer: Signer }) {
  const { items, loaded, error, more } = useHistory(signer);
  const { busy, run } = useAction();
  return (
    <>
      {!loaded && !error && <p>Loading your history…</p>}
      {loaded && items.length === 0 && <p>Nothing here yet. Your first payment will show here.</p>}
      <ul>
        {items.map((item) => (
          <HistoryLine key={item.id} item={item} />
        ))}
      </ul>
      {more && (
        <button type="button" disabled={busy !== null} onClick={() => run("more", more)}>
          {busy ? "Loading…" : "Show more"}
        </button>
      )}
      <Problem text={error} />
    </>
  );
}
