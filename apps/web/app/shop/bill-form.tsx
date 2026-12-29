"use client";

import { useState, type SubmitEvent } from "react";
import { NotebookPen } from "lucide-react";
import { MAX_TEXT, newOrder } from "@keepsies/core/bill.ts";
import { parseDollars } from "@keepsies/core/money.ts";
import { PANEL } from "@/components/shop/shop-shell";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { saveOpenBill, type Shop } from "@/lib/shop";
import { cn } from "@/lib/utils";

export function BillForm({ shop }: { shop: Shop }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const amount = parseDollars(text);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (amount !== null) saveOpenBill({ payee: shop.address, amount, order: newOrder(), shop: shop.name, note: note.trim() });
  };
  return (
    <form onSubmit={submit} className={cn("well justify-between gap-10 max-@3xl:flex-1 @3xl:min-h-150", PANEL)}>
      <h1 className="text-center text-xl font-medium tracking-tight">New bill</h1>
      <AmountInput id="amount" label="Amount in dollars" value={text} onChange={setText} className="figure-xl" />
      <div className="flex flex-col gap-2.5">
        <label className="flex min-h-16 items-center gap-3 rounded-full bg-surface-raised px-6">
          <NotebookPen aria-hidden className="size-5 shrink-0 text-text-secondary" />
          <span className="sr-only">What is it for?</span>
          <input
            value={note}
            maxLength={MAX_TEXT}
            autoComplete="off"
            onChange={(event) => setNote(event.target.value)}
            placeholder="What is it for?"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-text-muted"
          />
        </label>
        <Button type="submit" block disabled={amount === null} className="min-h-16">
          Show QR code
        </Button>
      </div>
    </form>
  );
}
