"use client";

import { useState, type SubmitEvent } from "react";
import Link from "next/link";
import type { NamedBill } from "@keepsies/core/bill.ts";
import { KeepsiesError, pay, type Signer } from "@keepsies/core/chain.ts";
import { dollars, shortAddress, units } from "@keepsies/core/money.ts";
import { keepOptions, spendable, type KeepOption, type Wallet } from "@keepsies/core/position.ts";
import { Problem } from "@/components/problem";
import { WalletGate } from "@/components/wallet-gate";
import { addKeepsake } from "@/lib/keepsake";
import { useReceipt } from "@/lib/receipt";
import { useAction, useWallet } from "@/lib/session";
import { Paid } from "./paid";

export function PayBill({ bill }: { bill: NamedBill }) {
  return (
    <>
      <h2>{dollars(bill.amount)}</h2>
      <p>
        To {bill.shop || "a shop"} ({shortAddress(bill.payee)})
      </p>
      <p>{bill.note}</p>
      <WalletGate>{(signer) => <PayWith key={bill.order} signer={signer} bill={bill} />}</WalletGate>
    </>
  );
}

function PayWith({ signer, bill }: { signer: Signer; bill: NamedBill }) {
  const { checked, receipt, error } = useReceipt(bill);
  const [hash, setHash] = useState<string | null>(null);
  const { wallet, error: walletError } = useWallet(signer.address);
  const mine = receipt?.buyer === signer.address;
  return (
    <>
      <div role="status">
        {receipt && mine && <Paid receipt={receipt} hash={hash} />}
        {!receipt && hash && <p>Paid. Getting the receipt…</p>}
      </div>
      {receipt && !mine && <p role="alert">Someone already paid this bill. Ask the shop for a new QR code.</p>}
      {!receipt && !hash && checked && wallet && <Choose signer={signer} bill={bill} wallet={wallet} onPaid={setHash} />}
      {!receipt && !hash && !(checked && wallet) && (
        <>
          <p>Checking the bill and your wallet…</p>
          <Problem text={error ?? walletError} />
        </>
      )}
    </>
  );
}

function Choose({ signer, bill, wallet, onPaid }: { signer: Signer; bill: NamedBill; wallet: Wallet; onPaid: (hash: string) => void }) {
  const { busy, error, run } = useAction();
  const options = keepOptions(wallet, bill.amount);
  const [chosen, setChosen] = useState(() => options.find(({ enough }) => enough)?.asset.contract);
  const option = options.find(({ asset }) => asset.contract === chosen);
  if (!busy && !options.some(({ enough }) => enough)) {
    return (
      <>
        <Problem text={error} />
        <p role="alert">You cannot pay this bill with what you have. The most you can spend now is {dollars(spendable(wallet))}.</p>
        <p>
          <Link href="/home">Home</Link> <Link href="/repay">Repay</Link>
        </p>
      </>
    );
  }
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!option) return;
    run("pay", async () => {
      const { asset, lock } = option;
      const hash = await pay(signer, bill, asset.contract, lock).catch((reason) => {
        if (reason instanceof KeepsiesError && reason.code === 2002) return null;
        throw reason;
      });
      if (!hash) return;
      onPaid(hash);
      addKeepsake({
        title: bill.note || bill.shop, kept: asset.code, amount: bill.amount.toString(), locked: lock.toString(),
        price: asset.price.toString(), decimals: asset.decimals, hash, at: Date.now(),
      });
    });
  };
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy !== null}>
        <legend>What do you want to keep?</legend>
        {options.map((each) => (
          <Option key={each.asset.contract} option={each} checked={each.asset.contract === chosen} onChoose={() => setChosen(each.asset.contract)} />
        ))}
      </fieldset>
      {option && (
        <p>
          This is a loan. You owe {dollars(bill.amount)} and {(wallet.interest * 100).toFixed(2)}% interest a year. If prices fall {Math.floor(option.fall * 100)}%,
          the pool can sell what you locked.
        </p>
      )}
      <button type="submit" disabled={busy !== null || !option?.enough}>
        {busy ? "Paying…" : `Pay ${dollars(bill.amount)}`}
      </button>
      <Problem text={error} />
    </form>
  );
}

function Option({ option, checked, onChoose }: { option: KeepOption; checked: boolean; onChoose: () => void }) {
  const { asset, lock, value, available, enough } = option;
  return (
    <p>
      <label>
        <input type="radio" name="keep" value={asset.contract} checked={checked} disabled={!enough} onChange={onChoose} /> {asset.code}: locks{" "}
        {units(lock, asset.decimals)} ({dollars(value)}). {enough ? "" : "Not enough. "}You have {units(available, asset.decimals)}.
      </label>
    </p>
  );
}
