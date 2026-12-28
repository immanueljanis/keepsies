"use client";

import { useState, type SubmitEvent } from "react";
import { MAX_TEXT, isAddress } from "@keepsies/core/bill.ts";
import { KeepsiesError, checkPayee } from "@keepsies/core/chain.ts";
import { Problem } from "@/components/problem";
import { createTestWallet, useAction, useSigner } from "@/lib/session";
import { saveShop } from "@/lib/shop";

async function checkedAddress(text: string): Promise<string> {
  if (!isAddress(text)) throw new KeepsiesError("This is not a Stellar address. It starts with G and has 56 characters.", null);
  await checkPayee(text);
  return text;
}

export function ShopForm() {
  const testWallet = useSigner("shop");
  const [own, setOwn] = useState(false);
  const { busy, error, run } = useAction();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    run("shop", async () => {
      const address = own ? await checkedAddress(text("address")) : (testWallet?.address ?? (await createTestWallet("shop")));
      saveShop({ name: text("name"), address });
    });
  };
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy !== null}>
        <legend>Where do you want to receive the dollars?</legend>
        <p>
          <label>
            <input type="radio" name="wallet" checked={!own} onChange={() => setOwn(false)} /> In a new Keepsies wallet. This is a test wallet in this browser.
          </label>
        </p>
        <p>
          <label>
            <input type="radio" name="wallet" checked={own} onChange={() => setOwn(true)} /> In my own Stellar wallet
          </label>
        </p>
      </fieldset>
      {own && (
        <>
          <p>
            You do not need this page. Turn on USDC in your wallet and show its receive QR code. The buyer scans it, types the amount and pays. Check in your
            wallet that the dollars arrived.
          </p>
          <p>To make a QR code with the amount in it, fill in this form.</p>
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
