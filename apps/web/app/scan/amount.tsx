"use client";

import { useEffect, useRef, type SubmitEvent } from "react";
import { newOrder, type NamedBill, type PayRequest } from "@keepsies/core/bill.ts";
import { KeepsiesError, checkPayee } from "@keepsies/core/chain.ts";
import { dollars, parseDollars } from "@keepsies/core/money.ts";
import { Problem } from "@/components/problem";
import { useAction } from "@/lib/session";

interface Props {
  request: PayRequest;
  onReady: (bill: NamedBill) => void;
  onCancel: () => void;
}

export function Amount({ request: { payee, amount: asked, note }, onReady, onCancel }: Props) {
  const { busy, error, run } = useAction();
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("amount") ?? "");
    run("check", async () => {
      const amount = asked ?? parseDollars(text);
      if (amount === null) throw new KeepsiesError("Type an amount in dollars, such as 5 or 5.25.", null);
      await checkPayee(payee);
      if (!left.current) onReady({ payee, amount, order: newOrder(), shop: "", note });
    });
  };
  return (
    <form onSubmit={submit}>
      <div id="request">
        <p>To {payee}</p>
        <p>Compare this with the address that the shop shows.</p>
        {asked !== null && <p>The code asks for {dollars(asked)}.</p>}
      </div>
      {asked === null && (
        <p>
          <label htmlFor="amount">Amount in dollars</label>
          <br />
          <input id="amount" name="amount" required inputMode="decimal" autoComplete="off" autoFocus aria-describedby="request" />
        </p>
      )}
      <button type="submit" disabled={busy !== null} autoFocus={asked !== null} aria-describedby="request">
        {busy ? "Checking the address…" : "Continue"}
      </button>{" "}
      <button type="button" disabled={busy !== null} onClick={onCancel}>
        Scan again
      </button>
      <Problem text={error} />
    </form>
  );
}
