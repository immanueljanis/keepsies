"use client";

import type { ReactNode } from "react";
import type { Signer } from "@keepsies/core/chain.ts";
import { createTestWallet, useAction, useSigner } from "@/lib/session";
import { useReady } from "@/lib/store";
import { Problem } from "./problem";

export function WalletGate({ children }: { children: (signer: Signer) => ReactNode }) {
  const ready = useReady();
  const signer = useSigner("buyer");
  const { busy, error, run } = useAction();
  if (!ready) return <p>Loading…</p>;
  if (signer) return children(signer);
  return (
    <section>
      <p>You need a test wallet first. It is free and holds no real money.</p>
      <button type="button" disabled={busy !== null} onClick={() => run("wallet", async () => void (await createTestWallet("buyer")))}>
        {busy ? "Making your wallet…" : "Make a test wallet"}
      </button>
      <Problem text={error} />
    </section>
  );
}
