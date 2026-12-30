"use client";

import { useState, type ReactNode } from "react";
import type { NamedBill } from "@keepsies/core/bill.ts";
import { KeepsiesError, pay, type Receipt, type Signer } from "@keepsies/core/chain.ts";
import { dollars, shortAddress, toNumber } from "@keepsies/core/money.ts";
import { keepOptions, spendable, type Wallet } from "@keepsies/core/position.ts";
import { wrongNote } from "@keepsies/core/rates.ts";
import { Loading } from "@/components/app/loading";
import { PaidView } from "@/components/app/paid-view";
import { BillSummary, PayView } from "@/components/app/pay-view";
import { TopBar } from "@/components/app/top-bar";
import { TransactionLink } from "@/components/transaction-link";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { celebrate } from "@/components/ui/toaster";
import { WalletGate } from "@/components/wallet-gate";
import { useRates } from "@/lib/rates";
import { useReceipt } from "@/lib/receipt";
import { assetChoices, loanTerms } from "@/lib/screens";
import { useAction, useWallet } from "@/lib/session";

const ALREADY_PAID = 2002;
const header = <TopBar title="Pay" back="/scan" />;
const shopOf = (bill: NamedBill) => bill.shop || shortAddress(bill.payee);
const noteOf = (bill: NamedBill) => [bill.note, bill.shop && shortAddress(bill.payee)].filter(Boolean).join(", ") || "Stellar wallet";
const summaryOf = (bill: NamedBill) => <BillSummary shop={shopOf(bill)} note={noteOf(bill)} amount={toNumber(bill.amount)} />;

export function PayBill({ bill }: { bill: NamedBill }) {
  return (
    <WalletGate header={header} intro={summaryOf(bill)}>
      {(signer) =>
        signer.address === bill.payee ? (
          <Stopped title="This is your own address. Scan the code of the shop." />
        ) : (
          <PayWith key={bill.order} signer={signer} bill={bill} />
        )
      }
    </WalletGate>
  );
}

function Stopped({ title, footer, lead }: { title: string; footer?: ReactNode; lead?: ReactNode }) {
  return (
    <Screen header={header} lead={lead} footer={footer ?? <ButtonLink href="/scan" block>Scan again</ButtonLink>}>
      <Notice title={title} />
    </Screen>
  );
}

function PayWith({ signer, bill }: { signer: Signer; bill: NamedBill }) {
  const { checked, receipt, error } = useReceipt(bill);
  const [hash, setHash] = useState<string | null>(null);
  const { wallet, error: walletError } = useWallet(signer.address);
  const problem = error ?? walletError;

  if (receipt && receipt.buyer !== signer.address) {
    return <Stopped title="Someone already paid this bill. Ask the shop for a new QR code." lead={summaryOf(bill)} />;
  }
  if (receipt && wallet) return <Paid bill={bill} receipt={receipt} wallet={wallet} hash={hash} />;
  if (hash || receipt) {
    return (
      <Screen header={header} footer={hash && <TransactionLink hash={hash} className="self-center" />} lead={summaryOf(bill)}>
        <p role="status" className="text-center text-lg font-medium">
          Paid. Getting the receipt
        </p>
      </Screen>
    );
  }
  if (checked && wallet) return <Choose signer={signer} bill={bill} wallet={wallet} onPaid={setHash} />;
  return problem ? (
    <Screen header={header} lead={summaryOf(bill)}>
      <Notice title={problem} />
    </Screen>
  ) : (
    <Loading header={header} label="Checking the bill and your wallet" />
  );
}

function Paid({ bill, receipt, wallet, hash }: { bill: NamedBill; receipt: Receipt; wallet: Wallet; hash: string | null }) {
  const kept = wallet.kept.find(({ contract }) => contract === receipt.kept);
  return (
    <PaidView
      kind="pay"
      to={shopOf(bill)}
      note={bill.note}
      amount={toNumber(receipt.amount)}
      code={kept?.code ?? "asset"}
      locked={toNumber(receipt.locked, kept?.decimals)}
      at={Number(receipt.paid_at) * 1000}
      hash={hash}
    />
  );
}

function Choose({ signer, bill, wallet, onPaid }: { signer: Signer; bill: NamedBill; wallet: Wallet; onPaid: (hash: string) => void }) {
  const { busy, error, run } = useAction();
  const { yields, fiat, loan } = useRates();
  const wrong = wrongNote(bill.note, bill.amount, fiat);
  const options = keepOptions(wallet, bill.amount);
  const [chosen, setChosen] = useState(() => options.find(({ enough }) => enough)?.asset.contract);
  const [open, setOpen] = useState(false);
  const option = options.find(({ asset, enough }) => asset.contract === chosen && enough);

  if (!busy && !options.some(({ enough }) => enough)) {
    return (
      <Stopped
        title={error ?? `This is more than you can spend. The most you can spend now is ${dollars(spendable(wallet))}.`}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <ButtonLink href="/home" variant="secondary">Home</ButtonLink>
            <ButtonLink href="/repay">Repay</ButtonLink>
          </div>
        }
        lead={summaryOf(bill)}
      />
    );
  }

  const confirm = () =>
    run("pay", async () => {
      if (!option) return;
      try {
        const hash = await pay(signer, bill, option.asset.contract, option.lock);
        onPaid(hash);
        celebrate(`${shopOf(bill)} got ${dollars(bill.amount)}`, `Your ${option.asset.code} is still yours`);
      } catch (reason) {
        // An earlier try went through after all. The receipt will say who paid.
        if (reason instanceof KeepsiesError && reason.code === ALREADY_PAID) return;
        setOpen(false);
        throw reason;
      }
    });

  return (
    <PayView
      shop={shopOf(bill)}
      note={noteOf(bill)}
      amount={toNumber(bill.amount)}
      warning={wrong && `The note says ${wrong.says}, but this bill is about ${wrong.worth}. Ask the shop.`}
      choices={assetChoices(options, yields)}
      chosen={option?.asset.contract}
      terms={option ? loanTerms(wallet, option, bill.amount, { yields, loan }) : null}
      open={open}
      busy={busy && "Paying"}
      problem={error}
      onChoose={setChosen}
      onOpen={(next) => !busy && setOpen(next)}
      onPay={confirm}
    />
  );
}
