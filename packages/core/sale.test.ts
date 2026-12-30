import assert from "node:assert/strict";
import { test } from "node:test";
import { TOKENS, TREASURY, UNIT } from "./config.ts";
import { saleFor, type Wallet } from "./position.ts";
import { isFair, termsOf, withdrawalsOf } from "./sale.ts";

const XLM = { contract: TOKENS.XLM.contract, code: "XLM", decimals: 7, price: 1_000_000n, free: 0n, saved: 157n * UNIT, weight: 0.96, canLock: true };
const wallet: Wallet = { kept: [XLM], dollars: 0n, debt: 5n * UNIT, collateralValue: 157n * UNIT / 10n, debtValue: 5n * UNIT, limitBps: 3_000n, interest: 0 };
const fair = termsOf(TREASURY, wallet.debt, saleFor(wallet)!);
const selling = (amount: bigint, contract = XLM.contract) => ({ ...fair, sells: [{ contract, amount: amount.toString() }] });

test("a wallet accepts its own sum, and two percent for a price that moves", () => {
  assert.deepEqual(fair.sells, [{ contract: XLM.contract, amount: (50n * UNIT).toString() }]);
  assert.equal(isFair(fair, wallet), true);
  assert.equal(isFair(selling(51n * UNIT), wallet), true);
});

test("a sale asks for each asset twice, so it stops when the asset is gone", () => {
  const partsOf = (amount: bigint) => withdrawalsOf({ contract: XLM.contract, amount: amount.toString() });
  assert.deepEqual(partsOf(50n * UNIT), [[3, XLM.contract, 50n * UNIT - 10n], [3, XLM.contract, 10n]]);
  assert.deepEqual(partsOf(11n), [[3, XLM.contract, 1n], [3, XLM.contract, 10n]]);
  assert.deepEqual(partsOf(10n), [[3, XLM.contract, 10n]]);
});

test("a wallet refuses an offer that takes more, pays less or comes from somebody else", () => {
  const refused = {
    more: selling(51n * UNIT + 1n),
    "another asset": selling(50n * UNIT, TOKENS.BTC.contract),
    "a second asset": { ...fair, sells: [...fair.sells, { contract: TOKENS.CETES.contract, amount: "1" }] },
    "a part of the debt": { ...fair, repay: (wallet.debt - 1n).toString() },
    "another buyer": { ...fair, buyer: TOKENS.USDC.asset.getIssuer()! },
  };
  for (const [name, offer] of Object.entries(refused)) assert.equal(isFair(offer, wallet), false, name);
  assert.equal(isFair(fair, { ...wallet, kept: [{ ...XLM, saved: UNIT }] }), false);
});
