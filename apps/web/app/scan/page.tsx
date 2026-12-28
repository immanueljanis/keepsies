"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { billLink, readCode, type NamedBill, type PayRequest } from "@keepsies/core/bill.ts";
import { Problem } from "@/components/problem";
import { Amount } from "./amount";
import { Camera } from "./camera";
import { Paste } from "./paste";

export default function ScanPage() {
  const router = useRouter();
  const [found, setFound] = useState<PayRequest | "bill" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const open = useCallback(
    (bill: NamedBill) => {
      setFound("bill");
      router.push(billLink("", bill));
    },
    [router],
  );
  const read = useCallback(
    (text: string) => {
      const code = readCode(text);
      if ("problem" in code) return setProblem(code.problem);
      setProblem(null);
      if ("request" in code) return setFound(code.request);
      open(code.bill);
    },
    [open],
  );
  return (
    <main>
      <h1>Scan to pay</h1>
      {found === null && (
        <>
          <p>Scan the QR code of the shop. A Keepsies bill and the receive code of a Stellar wallet both work.</p>
          <Camera onRead={read} />
          <Problem text={problem} />
          <Paste onRead={read} />
        </>
      )}
      {found === "bill" && <p>Opening the bill…</p>}
      {found !== null && found !== "bill" && <Amount request={found} onReady={open} onCancel={() => setFound(null)} />}
    </main>
  );
}
