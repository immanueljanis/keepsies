"use client";

import Link from "next/link";
import { HistoryList } from "@/components/history-list";
import { WalletGate } from "@/components/wallet-gate";

export default function KeepsiesPage() {
  return (
    <main>
      <h1>Keepsies</h1>
      <WalletGate>{(signer) => <HistoryList signer={signer} empty="Nothing here yet. Your first payment will show here." />}</WalletGate>
      <p>
        <Link href="/home">Home</Link>
      </p>
    </main>
  );
}
