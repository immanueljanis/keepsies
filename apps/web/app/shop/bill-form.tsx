"use client";

import type { SubmitEvent } from "react";
import { MAX_TEXT, newOrder } from "@keepsies/core/bill.ts";
import { KeepsiesError } from "@keepsies/core/chain.ts";
import { CENT, parseAmount, shortAddress } from "@keepsies/core/money.ts";
import { Problem } from "@/components/problem";
import { useAction } from "@/lib/session";
import { saveOpenBill, saveShop, type Shop } from "@/lib/shop";

export function BillForm({ shop }: { shop: Shop }) {
  const { error, run } = useAction();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run("bill", async () => {
      const amount = parseAmount(String(form.get("amount") ?? ""));
      if (amount === null || amount % CENT !== 0n) throw new KeepsiesError("Type an amount in dollars, such as 5 or 5.25.", null);
      saveOpenBill({ payee: shop.address, amount, order: newOrder(), shop: shop.name, note: String(form.get("note") ?? "").trim() });
    });
  };
  return (
    <>
      <p>
        {shop.name}, paid to {shortAddress(shop.address)}{" "}
        <button type="button" onClick={() => saveShop(null)}>
          Change
        </button>
      </p>
      <form onSubmit={submit}>
        <p>
          <label htmlFor="amount">Amount in dollars</label>
          <br />
          <input id="amount" name="amount" required inputMode="decimal" autoComplete="off" />
        </p>
        <p>
          <label htmlFor="note">Note</label>
          <br />
          <input id="note" name="note" maxLength={MAX_TEXT} autoComplete="off" />
        </p>
        <button type="submit">Show the QR code</button>
        <Problem text={error} />
      </form>
    </>
  );
}
