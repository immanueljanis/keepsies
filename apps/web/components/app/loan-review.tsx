import { Button } from "@/components/ui/button";
import { Explain } from "@/components/ui/explain";
import { Rows, type Row } from "@/components/ui/rows";
import { cost, percent, units, usd } from "@/lib/format";

export interface LoanTerms {
  amount: number;
  code: string;
  locks: number;
  /** Yearly interest, as a share. */
  rate: number;
  /** The same on mainnet, where a loan costs much more than in our test pool. */
  mainnetRate?: number | null;
  owedAfter: number;
  /** How far prices can fall before the pool can sell, as a share. */
  fall: number;
  /** What the asset pays in a year, as a share. Only a bond has it. */
  pays?: number;
  /** What is locked, in dollars. */
  value?: number;
}

interface Props {
  title: string;
  to: React.ReactNode;
  terms: LoanTerms;
  action: string;
  busy?: string | null;
  onConfirm?: () => void;
}

/** What the loan costs in a month, next to what a locked bond pays meanwhile. */
export const monthRows = ({ amount, rate, pays = 0, value = 0 }: LoanTerms): Row[] => [
  ...(pays > 0 ? [{ label: "Your bond pays you", value: `${cost((value * pays) / 12)} a month`, good: true }] : []),
  { label: pays > 0 ? "The loan costs" : "Interest", value: `${cost((amount * rate) / 12)} a month` },
];

export function LoanReview({ title, to, terms, action, busy, onConfirm }: Props) {
  const { amount, code, locks, rate, mainnetRate, owedAfter, fall, pays = 0 } = terms;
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
            ...monthRows(terms),
            { label: "You owe after", value: usd(owedAfter) },
          ]}
        />
      </div>
      <Button block busy={busy} onClick={onConfirm}>
        {action}
      </Button>
      <Explain label="Loan. Can be sold if prices crash">
        If prices fall {Math.floor(fall * 100)}% before you repay, the pool can sell what you locked. Interest is {percent(rate)} a year in this test pool{mainnetRate ? `, and ${percent(mainnetRate)} on mainnet` : ""}.
        {pays > 0 && ` ${code} pays ${percent(pays)} a year now, through its price. That price can also fall.`}
      </Explain>
    </div>
  );
}
