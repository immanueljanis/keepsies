import Link from "next/link";
import type { Receipt } from "@keepsies/core/chain.ts";
import { dollars } from "@keepsies/core/money.ts";
import { transactionLink } from "@/lib/explorer";

export function Paid({ receipt, hash }: { receipt: Receipt; hash: string | null }) {
  return (
    <section>
      <h2>Paid</h2>
      <p>The shop has {dollars(receipt.amount)}. You still own what you locked, and it comes back when you repay.</p>
      {hash && (
        <p>
          <a href={transactionLink(hash)} target="_blank" rel="noreferrer">
            See the transaction
          </a>
        </p>
      )}
      <p>
        <Link href="/home">Home</Link> <Link href="/repay">Repay</Link>
      </p>
    </section>
  );
}
