"use client";

import { useState, type SubmitEvent } from "react";
import { MAX_TEXT } from "@keepsies/core/bill.ts";
import { checkPayee } from "@keepsies/core/chain.ts";
import { Problem } from "@/components/problem";
import { createTestWallet, useAction, useSigner } from "@/lib/session";
import { saveShop } from "@/lib/shop";

export function ShopForm() {
  const testWallet = useSigner("shop");
  const [own, setOwn] = useState(false);
  const { busy, error, run } = useAction();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    run("shop", async () => {
      if (own) await checkPayee(text("address"));
      const address = own ? text("address") : (testWallet?.address ?? (await createTestWallet("shop")));
      saveShop({ name: text("name"), address });
    });
  };
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy !== null}>
        <legend>Get paid in</legend>
        <p>
          <label>
            <input type="radio" name="wallet" checked={!own} onChange={() => setOwn(false)} /> A Keepsies wallet (test)
          </label>
        </p>
        <p>
          <label>
            <input type="radio" name="wallet" checked={own} onChange={() => setOwn(true)} /> My own Stellar wallet
          </label>
        </p>
      </fieldset>
      {own && (
        <>
          <p>You can skip this page. Turn on USDC and show the receive QR code of your wallet. The buyer types the amount. Check the payment in your wallet.</p>
          <p>
            <label htmlFor="address">Your Stellar address</label>
            <br />
            <input id="address" name="address" required autoComplete="off" spellCheck={false} />
          </p>
        </>
      )}
      <p>
        <label htmlFor="name">Shop name</label>
        <br />
        <input id="name" name="name" required maxLength={MAX_TEXT} autoComplete="organization" />
      </p>
      <button type="submit" disabled={busy !== null}>
        {busy ? "Checking the address…" : "Continue"}
      </button>
      <Problem text={error} />
    </form>
  );
}
