"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { billLink, type NamedBill } from "@keepsies/core/bill.ts";
import { dollars, shortAddress } from "@keepsies/core/money.ts";
import { Problem } from "@/components/problem";
import { saveBill } from "@/lib/history";
import { useReceipt } from "@/lib/receipt";
import { saveOpenBill } from "@/lib/shop";

const QR_SIZE = 280;
const RETRY_MS = 5_000;

export function OpenBill({ bill }: { bill: NamedBill }) {
  const { receipt, error } = useReceipt(bill);
  const [code, setCode] = useState<string | null>(null);
  const link = billLink(window.location.origin, bill);
  useEffect(() => {
    QRCode.toDataURL(link, { width: QR_SIZE * 2, margin: 2 }).then(setCode, () => setCode(null));
  }, [link]);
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
  return (
    <section>
      <h2>{dollars(bill.amount)}</h2>
      <p>{bill.note}</p>
      <p role="status">{receipt ? `Paid by ${shortAddress(receipt.buyer)}` : "Waiting for the payment…"}</p>
      {!receipt && (
        <>
          {code && <Image src={code} alt="QR code that opens this bill" width={QR_SIZE} height={QR_SIZE} unoptimized />}
          <p>
            <a href={link} target="_blank" rel="noreferrer">
              Open the bill in this browser
            </a>
          </p>
          <p>Anyone who has this QR code can still pay it after you close it.</p>
          <Problem text={error} />
        </>
      )}
      <button type="button" onClick={() => saveOpenBill(null)}>
        {receipt ? "New bill" : "Close this bill"}
      </button>
    </section>
  );
}
