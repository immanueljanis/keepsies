"use client";

import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Banknote, Check, CircleSlash, FileText, Hourglass } from "lucide-react";
import { CASH_LIMIT, cashOutStep, finishCashOut, openCashOut, type CashOut as Request, type CashOutStep } from "@keepsies/core/cashout.ts";
import { messageOf, type Signer } from "@keepsies/core/chain.ts";
import { dollars, parseDollars, toNumber } from "@keepsies/core/money.ts";
import { keepOptions, spendable, type KeepOption, type Wallet } from "@keepsies/core/position.ts";
import { Loading } from "@/components/app/loading";
import { LoanReview, monthRows } from "@/components/app/loan-review";
import { PaidView } from "@/components/app/paid-view";
import { StateCard } from "@/components/app/state-card";
import { TopBar } from "@/components/app/top-bar";
import { Problem } from "@/components/problem";
import { AmountInput } from "@/components/ui/amount-input";
import { AssetPicker } from "@/components/ui/asset-picker";
import { Button, ButtonLink } from "@/components/ui/button";
import { Explain } from "@/components/ui/explain";
import { LeadCard } from "@/components/ui/lead-card";
import { Usd } from "@/components/ui/money";
import { Rows } from "@/components/ui/rows";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { Steps } from "@/components/ui/steps";
import { celebrate } from "@/components/ui/toaster";
import { WalletGate } from "@/components/wallet-gate";
import { units, usd } from "@/lib/format";
import { setPendingCashOut, usePendingCashOut } from "@/lib/pending";
import { useRates } from "@/lib/rates";
import { assetChoices, loanTerms } from "@/lib/screens";
import { useAction, useWallet } from "@/lib/session";
import { cn } from "@/lib/utils";

const QUICK = [1, 2, 5, 10];
const POLL_MS = 3_000;
const SERVICE = "Cash service";
const STEPS = ["Amount", "Form", "Confirm"];
const AT = { form: 1, send: 2, waiting: 3, done: 3, stopped: 3 };
const header = <TopBar title="Cash out" />;

interface Sent {
  hash: string | null;
  amount: number;
  code: string;
  locked: number;
  at: number;
}

export function CashOut() {
  return <WalletGate header={header}>{(signer) => <CashOutWith signer={signer} />}</WalletGate>;
}

function CashOutWith({ signer }: { signer: Signer }) {
  const { wallet, error } = useWallet(signer.address);
  const pending = usePendingCashOut(signer.address);
  const [sent, setSent] = useState<Sent | null>(null);
  if (sent) return <PaidView kind="cash-out" to={SERVICE} note="" {...sent} />;
  if (!wallet) {
    return error ? (
      <Screen header={header}>
        <Notice title={error} />
      </Screen>
    ) : (
      <Loading header={header} label="Loading your wallet" />
    );
  }
  if (!pending) return <Start signer={signer} wallet={wallet} />;
  return (
    <Continue
      key={pending.id}
      signer={signer}
      wallet={wallet}
      request={pending}
      onSent={(next) => {
        setSent(next);
        setPendingCashOut(signer.address, null);
      }}
    />
  );
}

/** Step 1: the amount, and what it costs you. */
function Start({ signer, wallet }: { signer: Signer; wallet: Wallet }) {
  const [text, setText] = useState("5");
  const rates = useRates();
  const { busy, error, run } = useAction();
  const amount = parseDollars(text);
  const most = spendable(wallet);
  const range = `Choose ${dollars(CASH_LIMIT.min)} to ${dollars(CASH_LIMIT.max)}`;
  const problem =
    amount === null || amount < CASH_LIMIT.min || amount > CASH_LIMIT.max
      ? range
      : amount > most
        ? `Choose ${dollars(most)} or less`
        : null;
  const option = amount !== null && !problem ? keepOptions(wallet, amount).find(({ enough }) => enough) : undefined;
  const terms = option && amount !== null ? loanTerms(wallet, option, amount, rates) : null;
  return (
    <Screen
      header={header}
      progress={<Steps names={STEPS} at={0} />}
      lead={
        <LeadCard className="py-7">
          <AmountInput id="cash-amount" label="How much cash?" value={text} onChange={setText} fill className="@3xl:text-8xl" />
          <div className="mt-5 grid grid-cols-4 gap-2">
            {QUICK.map((n) => {
              const on = amount !== null && toNumber(amount) === n;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setText(String(n))}
                  className={cn(
                    "min-h-11 rounded-full text-base font-medium transition duration-150 ease-soft active:scale-95",
                    on
                      ? "bg-accent text-accent-fg @3xl:bg-surface-raised @3xl:text-text-primary"
                      : "bg-surface-base hover:bg-surface-raised @3xl:bg-accent-fg/15 @3xl:hover:bg-accent-fg/25",
                  )}
                >
                  ${n}
                </button>
              );
            })}
          </div>
        </LeadCard>
      }
      footer={
        <Button
          block
          busy={busy && "One moment"}
          disabled={problem !== null}
          onClick={() => run("open", async () => void (amount && setPendingCashOut(signer.address, await openCashOut(signer, amount))))}
        >
          Continue
          <ArrowRight aria-hidden />
        </Button>
      }
    >
      {terms && (
        <section className="rounded-3xl bg-surface-raised pt-5 pb-1 @3xl:rounded-4xl @3xl:px-3 @3xl:pt-7 @3xl:pb-3">
          <h2 className="px-4 text-lg font-medium tracking-tight @3xl:text-2xl">What it takes</h2>
          <div className="mt-1.5">
            <Rows
              rows={[
                { label: "You sell", value: "Nothing", good: true },
                { label: "You lock", value: `${units(terms.locks)} ${terms.code}` },
                ...monthRows(terms),
                { label: "You owe after", value: usd(terms.owedAfter) },
              ]}
            />
          </div>
        </section>
      )}
      {problem && <Notice title={problem} />}
      <Problem text={error} />
      <Explain label="Test only, no real cash">The service follows the real steps, but it pays nothing. Do not type real details in its form.</Explain>
    </Screen>
  );
}

function useStep(request: Request) {
  const [state, setState] = useState<{ step: CashOutStep | null; error: string | null }>({ step: null, error: null });
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const next = await cashOutStep(request).then(
        (step) => ({ step, error: null }),
        (reason) => ({ step: null, error: messageOf(reason) }),
      );
      if (stopped) return;
      setState((before) => ({ step: next.step ?? before.step, error: next.error }));
      if (next.step !== "done" && next.step !== "stopped") timer = setTimeout(look, POLL_MS);
    };
    look();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [request]);
  return state;
}

interface ContinueProps {
  signer: Signer;
  wallet: Wallet;
  request: Request;
  onSent: (sent: Sent) => void;
}

/** Step 2: the form of the service, then the loan that pays it. */
function Continue({ signer, wallet, request, onSent }: ContinueProps) {
  const { step, error: stepError } = useStep(request);
  const rates = useRates();
  const { busy, error, run } = useAction();
  const amount = BigInt(request.amount);
  const options = keepOptions(wallet, amount);
  const [chosen, setChosen] = useState(() => options.find(({ enough }) => enough)?.asset.contract);
  const [open, setOpen] = useState(false);
  const option = options.find(({ asset, enough }) => asset.contract === chosen && enough);
  const ready = step === "send";
  const over = step === "done" || step === "stopped";

  const finish = (from: KeepOption) =>
    run("finish", async () => {
      try {
        const hash = await finishCashOut(signer, request, from.asset.contract);
        onSent({ hash, amount: toNumber(amount), code: from.asset.code, locked: toNumber(from.lock, from.asset.decimals), at: Date.now() });
        celebrate(`${usd(toNumber(amount))} is on its way`, `Your ${from.asset.code} is still yours`);
      } catch (reason) {
        setOpen(false);
        throw reason;
      }
    });

  return (
    <Screen
      header={header}
      progress={<Steps names={STEPS} at={step ? AT[step] : 1} />}
      lead={
        <LeadCard className="py-9">
          <h2 className="text-base text-text-secondary @3xl:text-lg">Cash out</h2>
          <p className="mt-3 @3xl:mt-auto">
            <Usd value={toNumber(amount)} className="figure-lg @3xl:text-8xl" />
          </p>
        </LeadCard>
      }
      open={open}
      onClose={() => !busy && setOpen(false)}
      sheetLabel="Review cash out"
      sheet={
        option && (
          <LoanReview
            title="You're cashing out"
            to={
              <>
                <Banknote aria-hidden />
                {SERVICE}
              </>
            }
            terms={loanTerms(wallet, option, amount, rates)}
            action="Confirm"
            busy={busy && "Sending"}
            onConfirm={() => finish(option)}
          />
        )
      }
      footer={
        <>
          {step === "form" && (
            <ButtonLink href={request.url} target="_blank" rel="noreferrer" block>
              Open the form
              <ArrowUpRight aria-hidden />
            </ButtonLink>
          )}
          {ready && (
            <Button block disabled={!option} onClick={() => setOpen(true)}>
              Review
              <ArrowRight aria-hidden />
            </Button>
          )}
          {step !== "waiting" && (
            <Button variant={over ? "primary" : "secondary"} block disabled={busy !== null} onClick={() => setPendingCashOut(signer.address, null)}>
              {over ? "Start a new cash out" : "Start over"}
            </Button>
          )}
        </>
      }
    >
      {step === null && !stepError && <div role="status" aria-label="Loading" className="well h-44 animate-pulse rounded-3xl" />}
      {step === "form" && (
        <StateCard icon={<FileText />} title="Fill in the form" note="It opens in a new tab. This page moves on when you are done. It is a test, so do not type real details." />
      )}
      {step === "waiting" && <StateCard icon={<Hourglass />} title="Working on it" note="The service has your dollars." />}
      {step === "done" && <StateCard icon={<Check />} title="This cash out is done" />}
      {step === "stopped" && <StateCard icon={<CircleSlash />} title="This cash out has ended" />}
      {ready && <AssetPicker choices={assetChoices(options, rates.yields)} value={option?.asset.contract} onChange={setChosen} />}
      {ready && !option && <Notice title={`Start over with ${dollars(spendable(wallet))} or less`} />}
      <Problem text={error ?? stepError} />
    </Screen>
  );
}
