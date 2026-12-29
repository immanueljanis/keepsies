"use client";

import { useState } from "react";
import { Share } from "lucide-react";
import { TransactionLink } from "@/components/transaction-link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Done } from "@/components/ui/done";
import { Usd } from "@/components/ui/money";
import { day, units, usd } from "@/lib/format";

interface Props {
  kind: "pay" | "cash-out";
  /** Who got the dollars. */
  to: string;
  note: string;
  amount: number;
  code: string;
  locked: number;
  at: number;
  hash?: string | null;
  footer?: React.ReactNode;
}

export function PaidView({ kind, to, note, amount, code, locked, at, hash, footer }: Props) {
  const [copied, setCopied] = useState(false);
  const cash = kind === "cash-out";

  async function share() {
    const text = `${usd(amount)} spent, ${code} kept. Keepsies`;
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // The person closed the share menu.
    }
  }

  return (
    <Done
      title={cash ? "Out, and still yours" : "Paid, and still yours"}
      figure={<Usd value={amount} className="figure-lg" />}
      note={note ? `${note}, ${day(at)}` : day(at)}
      rows={[
        { label: "To", value: to },
        { label: "You sold", value: "Nothing", good: true },
        { label: "Locked until you repay", value: `${units(locked)} ${code}` },
      ]}
      actions={
        <>
          <Button variant="secondary" size="md" onClick={share}>
            <Share aria-hidden />
            {copied ? "Copied" : "Share"}
          </Button>
          <ButtonLink href="/keepsies" variant="secondary" size="md">
            See Keepsie
          </ButtonLink>
        </>
      }
      footer={
        <>
          {hash && <TransactionLink hash={hash} className="self-center" />}
          {footer ?? <ButtonLink href="/home" block>Done</ButtonLink>}
        </>
      }
    />
  );
}
