"use client";

import { useState, type SubmitEvent } from "react";
import { withdrawAll, type Signer } from "@keepsies/core/chain.ts";
import { dollars, shortAddress, toNumber } from "@keepsies/core/money.ts";
import { Problem } from "@/components/problem";
import { PANEL } from "@/components/shop/shop-shell";
import { TransactionLink } from "@/components/transaction-link";
import { Button } from "@/components/ui/button";
import { Usd } from "@/components/ui/money";
import { TextField } from "@/components/ui/text-field";
import { useAction, useDollars } from "@/lib/session";
import { cn } from "@/lib/utils";

const EMPTY = "This wallet is empty now. If you withdrew, look in the wallet that you sent to.";

export function Balance({ signer }: { signer: Signer }) {
  const { balance, error, refresh } = useDollars(signer.address);
  const { busy, error: failure, run } = useAction();
  const [sent, setSent] = useState<{ hash: string; amount: bigint; to: string } | null>(null);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const to = String(new FormData(event.currentTarget).get("to") ?? "").trim();
    run("withdraw", async () => {
      try {
        setSent({ ...(await withdrawAll(signer, to)), to });
      } finally {
        await refresh();
      }
    });
  };
  return (
    <section className={cn("well justify-between gap-10 @3xl:min-h-150", PANEL)}>
      <div className="my-auto text-center">
        <h2 className="text-base text-text-secondary">Your balance</h2>
        <p className="mt-3">
          {balance === null ? <span className="figure figure-lg">…</span> : <Usd value={toNumber(balance)} className="figure-lg" />}
        </p>
        <div role="status">
          {sent && (
            <div className="mt-5">
              <p className="text-lg font-medium text-status-positive">
                Sent {dollars(sent.amount)} to {shortAddress(sent.to)}
              </p>
              <TransactionLink hash={sent.hash} />
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <Problem text={failure && balance === 0n ? EMPTY : (failure ?? error)} />
        {balance !== 0n && (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <TextField id="to" label="Withdraw everything to" fill="raised" required hint="Your own Stellar wallet with USDC turned on. Do not use an exchange address." />
            <Button type="submit" block busy={busy && "Sending"} disabled={balance === null}>
              Withdraw
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
