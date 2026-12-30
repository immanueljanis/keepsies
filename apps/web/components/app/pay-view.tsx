"use client";

import { ArrowRight, Lock, Store } from "lucide-react";
import { AssetPicker, type AssetChoice } from "@/components/ui/asset-picker";
import { Button } from "@/components/ui/button";
import { LeadCard } from "@/components/ui/lead-card";
import { Usd } from "@/components/ui/money";
import { Problem } from "@/components/problem";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { usd } from "@/lib/format";
import { LoanReview, type LoanTerms } from "./loan-review";
import { TopBar } from "./top-bar";

interface Props {
  shop: string;
  note: string;
  amount: number;
  warning?: string | null;
  choices: AssetChoice[];
  chosen: string | undefined;
  terms: LoanTerms | null;
  open: boolean;
  busy?: string | null;
  problem?: string | null;
  action?: React.ReactNode;
  onChoose?: (id: string) => void;
  onOpen?: (open: boolean) => void;
  onPay?: () => void;
}

export function BillSummary({ shop, note, amount, warning }: { shop: string; note: string; amount: number; warning?: string | null }) {
  return (
    <>
      <section className="flex items-center gap-3 rounded-3xl bg-surface-raised p-4">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg">
          <Store className="size-5" />
        </span>
        <p className="min-w-0 text-sm text-text-secondary">
          <b className="block truncate text-base font-medium text-text-primary">{shop}</b>
          <span className="line-clamp-2 break-words">{note}</span>
        </p>
      </section>
      {warning && <Notice title={warning} />}
      <LeadCard className="py-9">
        <h2 className="text-base text-text-secondary @3xl:text-lg">Amount</h2>
        <p className="mt-3 @3xl:mt-auto">
          <Usd value={amount} className="figure-lg @3xl:text-8xl" />
        </p>
      </LeadCard>
    </>
  );
}

export function PayView({ shop, note, amount, warning, choices, chosen, terms, open, busy, problem, action, onChoose, onOpen, onPay }: Props) {
  return (
    <Screen
      header={<TopBar title="Pay" back="/scan" />}
      lead={<BillSummary shop={shop} note={note} amount={amount} warning={warning} />}
      open={open}
      onClose={() => onOpen?.(false)}
      sheetLabel="Review payment"
      sheet={
        terms && (
          <LoanReview
            title="You're paying"
            to={
              <>
                <Store aria-hidden />
                <span className="truncate">{shop}</span>
              </>
            }
            terms={terms}
            action={`Pay ${usd(amount)}`}
            busy={busy}
            onConfirm={onPay}
          />
        )
      }
      footer={
        action ?? (
          <Button block disabled={!terms} onClick={() => onOpen?.(true)}>
            <ArrowRight aria-hidden />
            Review {usd(amount)}
          </Button>
        )
      }
    >
      <AssetPicker choices={choices} value={chosen} onChange={onChoose} />
      <p className="flex items-center justify-center gap-2 text-sm text-text-secondary">
        <Lock aria-hidden className="size-4" />
        Locked, not sold
      </p>
      <Problem text={problem ?? null} />
    </Screen>
  );
}
