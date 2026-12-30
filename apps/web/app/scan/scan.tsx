"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Store } from "lucide-react";
import { billLink, newOrder, readCode, type NamedBill, type PayRequest } from "@keepsies/core/bill.ts";
import { TREASURY, UNIT } from "@keepsies/core/config.ts";
import { Loading } from "@/components/app/loading";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { TextField } from "@/components/ui/text-field";
import { saveBill } from "@/lib/history";
import { SAMPLE } from "@/lib/sample";
import { Amount } from "./amount";
import { Camera } from "./camera";

export function Scan() {
  const router = useRouter();
  const [found, setFound] = useState<PayRequest | "bill" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const open = useCallback(
    (bill: NamedBill) => {
      setFound("bill");
      router.push(billLink("", bill));
    },
    [router],
  );
  const read = useCallback(
    (text: string) => {
      if (!text.trim()) return setProblem("Paste the link or address the shop gave you.");
      const code = readCode(text);
      if ("problem" in code) return setProblem(code.problem);
      setProblem(null);
      setPasting(false);
      if ("request" in code) return setFound(code.request);
      open(code.bill);
    },
    [open],
  );

  /** A bill of our own test wallet, for a visitor who has no shop to scan. */
  function trySample() {
    const bill = { payee: TREASURY, amount: BigInt(SAMPLE.usd) * UNIT, order: newOrder(), shop: SAMPLE.shop, note: SAMPLE.title };
    void saveBill(bill).catch(() => null);
    open(bill);
  }

  async function paste() {
    const field = form.current?.elements.namedItem("code") as HTMLInputElement;
    try {
      field.value = await navigator.clipboard.readText();
      read(field.value);
    } catch {
      // The browser keeps the clipboard closed, so the person pastes by hand.
      field.focus();
    }
  }

  if (found === "bill") return <Loading header={<TopBar title="Pay" back="/scan" />} label="Opening the bill" />;
  if (found) return <Amount request={found} onReady={open} onCancel={() => setFound(null)} />;
  return (
    <Screen
      header={<TopBar title="Scan to pay" />}
      open={pasting}
      onClose={() => setPasting(false)}
      sheetLabel="Paste a code"
      sheet={
        <form
          ref={form}
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            read(String(new FormData(event.currentTarget).get("code") ?? ""));
          }}
        >
          <TextField
            id="code"
            label="Bill link or Stellar address"
            fill="raised"
            placeholder="https:// or G..."
            required
            error={problem}
            onChange={() => setProblem(null)}
            action={
              <button type="button" onClick={paste} className="min-h-11 rounded-full bg-surface-base px-4 text-sm font-medium transition duration-150 active:scale-95">
                Paste
              </button>
            }
          />
          <Button type="submit" block>
            Open
          </Button>
        </form>
      }
      footer={
        <>
          <Button block onClick={trySample}>
            <Store aria-hidden />
            Try a sample shop
          </Button>
          <Button
            variant="secondary"
            block
            onClick={() => {
              setProblem(null);
              setPasting(true);
            }}
          >
            <Link2 aria-hidden />
            Paste a link or address
          </Button>
        </>
      }
    >
      <Camera onRead={read} />
      <p role="status" className="text-center text-base text-text-secondary">
        {(!pasting && problem) || "Point at the shop's code"}
      </p>
    </Screen>
  );
}
