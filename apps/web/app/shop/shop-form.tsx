"use client";

import type { SubmitEvent } from "react";
import { MAX_TEXT, isAddress } from "@keepsies/core/bill.ts";
import { KeepsiesError, canReceiveDollars } from "@keepsies/core/chain.ts";
import { Problem } from "@/components/problem";
import { createTestWallet, useAction, useSigner } from "@/lib/session";
import { saveShop } from "@/lib/shop";

async function checkedAddress(text: string): Promise<string> {
  if (!isAddress(text)) throw new KeepsiesError("This is not a Stellar address. It starts with G and has 56 characters.", null);
  if (!(await canReceiveDollars(text))) throw new KeepsiesError("This address cannot receive USDC yet. Turn on USDC in that wallet first.", null);
  return text;
}

export function ShopForm() {
  const testWallet = useSigner("shop");
  const { busy, error, run } = useAction();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    run("shop", async () => {
      const typed = text("address");
      const address = typed ? await checkedAddress(typed) : (testWallet?.address ?? (await createTestWallet("shop")));
      saveShop({ name: text("name"), address });
    });
  };
  return (
    <form onSubmit={submit}>
      <p>
        <label htmlFor="name">Shop name</label>
        <br />
        <input id="name" name="name" required maxLength={MAX_TEXT} autoComplete="organization" />
      </p>
      <p>
        <label htmlFor="address">Stellar address that receives the USDC</label>
        <br />
        <input id="address" name="address" autoComplete="off" spellCheck={false} aria-describedby="address-help" />
      </p>
      <p id="address-help">Leave it empty to get a test address.</p>
      <button type="submit" disabled={busy !== null}>
        {busy ? "Checking the address…" : "Continue"}
      </button>
      <Problem text={error} />
    </form>
  );
}
