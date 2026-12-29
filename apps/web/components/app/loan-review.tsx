import { Button } from "@/components/ui/button";
import { Explain } from "@/components/ui/explain";
import { Rows } from "@/components/ui/rows";
import { cost, percent, units, usd } from "@/lib/format";

export interface LoanTerms {
  amount: number;
  code: string;
  locks: number;
  /** Yearly interest, as a share. */
  rate: number;
  owedAfter: number;
  /** How far prices can fall before the pool can sell, as a share. */
  fall: number;
}

interface Props {
  title: string;
  to: React.ReactNode;
  terms: LoanTerms;
  action: string;
  busy?: string | null;
  onConfirm?: () => void;
}

export function LoanReview({ title, to, terms: { amount, code, locks, rate, owedAfter, fall }, action, busy, onConfirm }: Props) {
  return (
    <div className="text-center">
      <h2 className="text-base text-text-secondary">{title}</h2>
      <p className="figure figure-md mt-3">{usd(amount)}</p>
      <p className="mt-4 flex justify-center text-base">
        <span className="sr-only">To</span>
        <span className="flex min-w-0 items-center gap-2 rounded-full bg-accent py-2 pr-4 pl-3 font-medium text-accent-fg [&_svg]:size-4 [&_svg]:shrink-0">
          {to}
        </span>
      </p>
      <div className="my-4 rounded-3xl bg-surface-base">
        <Rows
          lines={false}
          rows={[
            { label: "You sell", value: "Nothing", good: true },
            { label: "Locked", value: `${units(locks)} ${code}` },
            { label: "Interest", value: `${cost((amount * rate) / 12)} a month` },
            { label: "You owe after", value: usd(owedAfter) },
          ]}
        />
      </div>
      <Button block busy={busy} onClick={onConfirm}>
        {action}
      </Button>
      <Explain label="Loan. Can be sold if prices crash">
        If prices fall {Math.floor(fall * 100)}% before you repay, the pool can sell what you locked. Interest is {percent(rate)} a year now.
      </Explain>
    </div>
  );
}
