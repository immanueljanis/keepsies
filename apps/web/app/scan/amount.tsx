"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { newOrder, type NamedBill, type PayRequest } from "@keepsies/core/bill.ts";
import { checkPayee } from "@keepsies/core/chain.ts";
import { parseDollars, toNumber } from "@keepsies/core/money.ts";
import { TopBar } from "@/components/app/top-bar";
import { Problem } from "@/components/problem";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { Usd } from "@/components/ui/money";
import { Screen } from "@/components/ui/screen";
import { useAction } from "@/lib/session";

interface Props {
  request: PayRequest;
  onReady: (bill: NamedBill) => void;
  onCancel: () => void;
}

export function Amount({ request: { payee, amount: asked, note }, onReady, onCancel }: Props) {
  const { busy, error, run } = useAction();
  const [text, setText] = useState("");
  const amount = asked ?? parseDollars(text);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (amount === null) return;
    run("check", async () => {
      await checkPayee(payee);
      if (!left.current) onReady({ payee, amount, order: newOrder(), shop: "", note });
    });
  };
  return (
    <form onSubmit={submit} className="h-full">
      <Screen
        header={<TopBar title="Pay a wallet" back="/scan" />}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" disabled={busy !== null} onClick={onCancel}>
              Scan again
            </Button>
            <Button type="submit" busy={busy && "Checking"} disabled={amount === null}>
              Continue
            </Button>
          </div>
        }
      >
        <section className="well rounded-3xl px-4 py-10 text-center">
          {asked === null ? (
            <AmountInput id="amount" label="Amount in dollars" value={text} onChange={setText} />
          ) : (
            <>
              <h2 className="text-base text-text-secondary">The code asks for</h2>
              <p className="mt-3">
                <Usd value={toNumber(asked)} className="figure-lg" />
              </p>
            </>
          )}
        </section>
        <section className="rounded-3xl bg-surface-raised p-5">
          <h2 className="text-base text-text-secondary">To</h2>
          <p className="mt-2 text-base font-medium break-all">{payee}</p>
          <p className="mt-3 text-sm text-text-secondary">Check that the shop shows the same address.</p>
        </section>
        <Problem text={error} />
      </Screen>
    </form>
  );
}
