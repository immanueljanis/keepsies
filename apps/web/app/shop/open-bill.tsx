"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { billLink, type NamedBill } from "@keepsies/core/bill.ts";
import type { Receipt } from "@keepsies/core/chain.ts";
import { shortAddress, toNumber } from "@keepsies/core/money.ts";
import { Problem } from "@/components/problem";
import { PANEL } from "@/components/shop/shop-shell";
import { Button } from "@/components/ui/button";
import { Explain } from "@/components/ui/explain";
import { Usd } from "@/components/ui/money";
import { saveBill } from "@/lib/history";
import { useReceipt } from "@/lib/receipt";
import { saveOpenBill } from "@/lib/shop";
import { cn } from "@/lib/utils";

const RETRY_MS = 5_000;

export function OpenBill({ bill }: { bill: NamedBill }) {
  const { receipt, error } = useReceipt(bill);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const save = () =>
      saveBill(bill).catch(() => {
        if (!stopped) timer = setTimeout(save, RETRY_MS);
      });
    save();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [bill]);
  return receipt ? <Received bill={bill} receipt={receipt} /> : <Waiting bill={bill} error={error} />;
}

function Waiting({ bill, error }: { bill: NamedBill; error: string | null }) {
  const [copied, setCopied] = useState(false);
  const link = billLink(window.location.origin, bill);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy the link", link);
    }
  }

  return (
    <section className={cn("well items-center justify-center gap-6 text-center @3xl:gap-8", PANEL)}>
      <div>
        <p role="status" className="flex items-center justify-center gap-2 text-base font-medium">
          <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-status-positive" />
          Waiting for the payment
        </p>
        <h1 className="mt-5">
          <Usd value={toNumber(bill.amount)} className="figure-lg" />
        </h1>
        {bill.note && <p className="mt-3 text-lg text-text-secondary">{bill.note}</p>}
      </div>
      <a
        href={link}
        target="_blank"
        rel="noreferrer"
        aria-label="Open the bill in this browser"
        className="w-full max-w-84 animate-pop rounded-4xl bg-surface-raised p-7"
      >
        <QRCodeSVG value={link} level="M" size={280} bgColor="transparent" fgColor="currentColor" className="h-auto w-full" />
      </a>
      <Problem text={error} />
      <div className="w-full max-w-lg">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="px-3 text-base" onClick={() => saveOpenBill(null)}>
            Close bill
          </Button>
          <Button className="px-3 text-base" onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? "Copied" : "Copy link"}
          </Button>
        </div>
        <Explain label="A closed bill can still be paid">Anyone who has this QR code can pay it later. The dollars still go to your wallet.</Explain>
      </div>
    </section>
  );
}

function Received({ bill, receipt }: { bill: NamedBill; receipt: Receipt }) {
  return (
    <section className={cn("well items-center justify-between gap-8 text-center max-@3xl:flex-1 @3xl:min-h-150", PANEL)}>
      <span />
      <div role="status" className="flex flex-col items-center">
        <span aria-hidden className="flex size-24 animate-pop items-center justify-center rounded-full bg-status-positive text-accent-fg">
          <Check className="size-11" strokeWidth={2} />
        </span>
        <p className="mt-7">
          <Usd value={toNumber(bill.amount)} className="figure-xl" />
        </p>
        <h1 className="mt-4 text-3xl font-medium tracking-tight">In your wallet</h1>
        <p className="mt-2 text-base text-text-secondary">Full price in USDC, from {shortAddress(receipt.buyer)}</p>
      </div>
      <Button block className="min-h-16" onClick={() => saveOpenBill(null)}>
        New bill
      </Button>
    </section>
  );
}
