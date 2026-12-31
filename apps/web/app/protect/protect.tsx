"use client";

import { useState } from "react";
import { Check, ShieldAlert, ShieldCheck } from "lucide-react";
import { getWallet, type Signer } from "@keepsies/core/chain.ts";
import { MOST_PER_SALE } from "@keepsies/core/config.ts";
import { dollars, toNumber } from "@keepsies/core/money.ts";
import { REPAY_MARGIN, safety, type Wallet } from "@keepsies/core/position.ts";
import { covers, fallUntil, levels, listedIn, salesAfter, stopProtection } from "@keepsies/core/protection.ts";
import { Loading } from "@/components/app/loading";
import { StateCard } from "@/components/app/state-card";
import { TopBar } from "@/components/app/top-bar";
import { Problem } from "@/components/problem";
import { TransactionLink } from "@/components/transaction-link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Done } from "@/components/ui/done";
import { Explain } from "@/components/ui/explain";
import { LeadCard } from "@/components/ui/lead-card";
import { Usd } from "@/components/ui/money";
import { Notice } from "@/components/ui/notice";
import { Rows, type Row } from "@/components/ui/rows";
import { Screen } from "@/components/ui/screen";
import { WalletGate } from "@/components/wallet-gate";
import { units } from "@/lib/format";
import { turnOn, useProtection } from "@/lib/protection";
import { useAction, useWallet } from "@/lib/session";
import { LevelPicker, soldText } from "./level-picker";

interface Used {
  hash: string;
  before: Wallet;
  /** Unknown when the wallet could not be read after the sale. */
  after: Wallet | null;
}

const header = <TopBar title="Auto-protect" />;
const wholePercent = (share: number) => `${Math.round(share * 100)}%`;

export function Protect() {
  return <WalletGate header={header}>{(signer) => <ProtectWith signer={signer} />}</WalletGate>;
}

function ProtectWith({ signer }: { signer: Signer }) {
  const { wallet, error, refresh } = useWallet(signer.address);
  const { value: status, error: unknown, refresh: look } = useProtection(signer);
  const { busy, error: failure, run } = useAction();
  const [chosen, setChosen] = useState<number | null>(null);
  const [used, setUsed] = useState<Used | null>(null);

  if (used) return <Success {...used} />;
  if (!wallet || !status) {
    const problem = error ?? unknown;
    return problem ? <Screen header={header}><Notice title={problem} /></Screen> : <Loading header={header} label="Loading your wallet" />;
  }

  const { terms } = status;
  const stop = () =>
    run("stop", async () => {
      await stopProtection(signer);
      await look();
    });
  const turnOff = terms && (
    <Button variant="secondary" block busy={busy === "stop" && "Turning it off"} disabled={busy !== null} onClick={stop}>
      Turn off
    </Button>
  );
  const problem = <Problem text={failure ?? error ?? unknown} />;
  const steps = levels(wallet);
  if (wallet.debt === 0n) {
    return terms ? (
      <Nothing icon={<ShieldCheck />} title="On for your next loan" note="You owe nothing now. Lock the same assets again, and Auto-protect looks after that loan too." href="/home" action="Back home" turnOff={turnOff}>{problem}</Nothing>
    ) : (
      <Nothing icon={<Check />} title="Nothing to protect" note="Auto-protect is for a loan, and you owe nothing." href="/home" action="Back home" />
    );
  }
  if (wallet.debt + REPAY_MARGIN > MOST_PER_SALE) {
    return <Nothing icon={<ShieldAlert />} title={`You owe ${dollars(wallet.debt)}`} note={`On testnet, Auto-protect repays loans below ${dollars(MOST_PER_SALE)}.`} href="/repay" action="Repay it yourself" turnOff={turnOff}>{problem}</Nothing>;
  }
  const isOn = terms !== null && covers(terms, wallet);
  if (steps.length === 0 && !isOn) {
    return safety(wallet).level === "safe" ? (
      <Nothing icon={<Check />} title="This loan is very small" note="Prices would have to fall almost to zero before the pool can sell what you locked." href="/home" action="Back home" turnOff={turnOff}>{problem}</Nothing>
    ) : (
      <Nothing icon={<ShieldAlert />} title="Repay this loan now" note="Prices are too close to the point where the pool can sell what you locked." href="/repay" action="Repay" turnOff={turnOff}>{problem}</Nothing>
    );
  }

  const fall = isOn ? fallUntil(wallet, terms.at) : steps.includes(chosen ?? 0) ? chosen! : steps[Math.floor(steps.length / 2)];
  const start = (label: string, how: number | "now") =>
    run(label, async () => {
      const { before, answer } = await turnOn(signer, how);
      if (!answer.on) return setUsed({ hash: answer.hash, before, after: await getWallet(signer.address).catch(() => null) });
      await Promise.all([refresh(), look()]);
    });

  return (
    <Screen
      header={header}
      lead={
        <LeadCard className="py-10">
          <h2 className="text-base text-text-secondary @3xl:text-lg">{isOn ? "On. It sells when prices fall" : "It sells when prices fall"}</h2>
          <p className="mt-3 @3xl:mt-auto">
            <span className="figure figure-lg @3xl:text-8xl">{wholePercent(fall)}</span>
          </p>
          <p className="mx-auto mt-3 max-w-72 text-base text-text-secondary @3xl:mx-0">Then it sells just enough to repay your {dollars(wallet.debt)}. You get the rest back.</p>
        </LeadCard>
      }
      footer={
        <>
          {!isOn && (
            <Button block busy={busy === "start" && "Turning it on"} disabled={busy !== null} onClick={() => start("start", fall)}>
              Turn on Auto-protect
            </Button>
          )}
          {turnOff}
          <Button variant="secondary" block busy={busy === "now" && "Selling and repaying"} disabled={busy !== null} onClick={() => start("now", "now")}>
            Try it: sell and repay now
          </Button>
        </>
      }
    >
      {terms && !isOn && <Notice title="Your loan has changed. Turn Auto-protect on again." />}
      {isOn ? (
        <div className="rounded-3xl bg-surface-raised">
          <Rows rows={rowsAt(listedIn(wallet, terms), fall)} />
        </div>
      ) : (
        <LevelPicker wallet={wallet} steps={steps} value={fall} onChange={setChosen} />
      )}
      <Explain label="How it works">
        You sign once. That allows one thing: repay this loan and sell just enough of what you locked, at the price of that moment. Our server checks prices every ten minutes, for about 170 days.
        On testnet our own test wallet buys. If our server is down, nothing is sold. To try it is to act as if prices already fell, and that sale is real.
      </Explain>
      {problem}
    </Screen>
  );
}

interface NothingProps {
  icon: React.ReactNode;
  title: string;
  note: string;
  href: string;
  action: string;
  /** An earlier permission can still be on. */
  turnOff?: React.ReactNode;
  children?: React.ReactNode;
}

/** There is no level to choose. */
function Nothing({ href, action, turnOff, children, ...state }: NothingProps) {
  return (
    <Screen
      header={header}
      footer={
        <>
          <ButtonLink href={href} block>
            {action}
          </ButtonLink>
          {turnOff}
        </>
      }
    >
      <StateCard {...state} />
      {children}
    </Screen>
  );
}

/** What the sale does at the lower price. */
function rowsAt(wallet: Wallet, fall: number): Row[] {
  const sales = salesAfter(wallet, fall);
  return wallet.kept
    .filter(({ saved }) => saved > 0n)
    .flatMap((asset) => {
      const amount = sales.find((sale) => sale.asset.contract === asset.contract)?.amount ?? 0n;
      const back = { label: "You get back", value: soldText({ asset, amount: asset.saved - amount }), good: true };
      return amount > 0n ? [{ label: "Sells about", value: soldText({ asset, amount }) }, back] : [back];
    });
}

function Success({ hash, before, after }: Used) {
  const rows = before.kept
    .filter(({ saved }) => saved > 0n)
    .flatMap((asset): Row[] => {
      const now = after?.kept.find(({ contract }) => contract === asset.contract);
      if (!now) return [];
      const back = now.free - asset.free;
      const sold = asset.saved - back;
      return [
        ...(sold > 0n ? [{ label: `Sold ${asset.code}`, value: soldText({ asset, amount: sold }) }] : []),
        ...(back > 0n ? [{ label: `Unlocked ${asset.code}`, value: `${units(toNumber(back, asset.decimals))} ${asset.code}`, good: true }] : []),
      ];
    });
  return (
    <Done
      title="Repaid by Auto-protect"
      figure={<Usd value={toNumber(before.debt)} className="figure-lg" />}
      note="It sold just enough. The rest is back in your wallet."
      rows={rows}
      footer={
        <>
          <TransactionLink hash={hash} className="self-center" />
          <ButtonLink href="/home" block>
            Done
          </ButtonLink>
        </>
      }
    />
  );
}
