"use client";

import { useState, type SubmitEvent } from "react";
import { withdrawAll, type Signer } from "@keepsies/core/chain.ts";
import { dollars, shortAddress } from "@keepsies/core/money.ts";
import { Problem } from "@/components/problem";
import { transactionLink } from "@/lib/explorer";
import { useAction, useDollars } from "@/lib/session";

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
    <section>
      <h2>Balance {balance === null ? "…" : dollars(balance)}</h2>
      <div role="status">
        {sent && (
          <p>
            Sent {dollars(sent.amount)} to {shortAddress(sent.to)}.{" "}
            <a href={transactionLink(sent.hash)} target="_blank" rel="noreferrer">
              See the transaction
            </a>
          </p>
        )}
      </div>
      {balance !== 0n && (
        <form onSubmit={submit}>
          <label htmlFor="to">Withdraw everything to</label>
          <br />
          <input id="to" name="to" required autoComplete="off" spellCheck={false} aria-describedby="to-help" />{" "}
          <button type="submit" disabled={busy !== null}>
            {busy ? "Sending…" : "Withdraw"}
          </button>
          <p id="to-help">Your own Stellar wallet with USDC turned on. Do not use an exchange address.</p>
        </form>
      )}
      <Problem text={failure && balance === 0n ? EMPTY : (failure ?? error)} />
    </section>
  );
}
