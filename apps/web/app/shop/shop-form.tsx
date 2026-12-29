"use client";

import { useState, type SubmitEvent } from "react";
import { MAX_TEXT } from "@keepsies/core/bill.ts";
import { checkPayee } from "@keepsies/core/chain.ts";
import { Problem } from "@/components/problem";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { createTestWallet, useAction, useSigner } from "@/lib/session";
import { saveShop } from "@/lib/shop";
import { cn } from "@/lib/utils";

const WALLETS = [
  { own: false, title: "A new test wallet", note: "We make it for you" },
  { own: true, title: "My own Stellar wallet", note: "With USDC turned on" },
];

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
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 py-8">
      <h1 className="section-title text-center">Open your shop</h1>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <TextField id="name" label="Shop name" fill="raised" required maxLength={MAX_TEXT} autoComplete="organization" />
        <fieldset disabled={busy !== null} className="min-w-0">
          <legend className="mb-2.5 px-1 text-base text-text-secondary">Get paid in</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {WALLETS.map((option) => (
              <label
                key={option.title}
                className={cn(
                  "relative cursor-pointer rounded-3xl bg-surface-raised p-5 ring-2 ring-inset transition duration-200 ease-soft",
                  own === option.own ? "ring-accent" : "ring-transparent",
                )}
              >
                <input type="radio" name="wallet" checked={own === option.own} onChange={() => setOwn(option.own)} className="absolute opacity-0" />
                <b className="block text-base font-medium">{option.title}</b>
                <span className="text-sm text-text-secondary">{option.note}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {own && (
          <TextField
            id="address"
            label="Your Stellar address"
            fill="raised"
            required
            hint="Or skip this page: show the receive code of your wallet, and the buyer types the amount."
          />
        )}
        <Problem text={error} />
        <Button type="submit" block className="min-h-16" busy={busy && (own ? "Checking the address" : "Making your wallet")}>
          Continue
        </Button>
      </form>
    </main>
  );
}
