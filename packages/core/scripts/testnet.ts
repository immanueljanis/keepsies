import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Keypair, Operation } from "@stellar/stellar-sdk";
import { newOrder } from "../bill.ts";
import { finishCashOut } from "../cashout.ts";
import { BLEND, KeepsiesError, canReceiveDollars, getReceipt, getWallet, invoke, pay, prepareWallet, repayAll, send, submitArgs, type Signer } from "../chain.ts";
import { BLEND_POOL, TOKENS, UNIT, type TokenCode } from "../config.ts";
import { lockFor, saleFor, spendable, type Wallet } from "../position.ts";
import { acceptSale, offerSale } from "../sale.ts";

const signerOf = (key: Keypair): Signer => ({ address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) });
const treasury = signerOf(Keypair.fromSecret(execFileSync("stellar", ["keys", "secret", "keepsies-treasury"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()));
const [buyer, shop, person, anchor, collector, kiosk, holder] = Array.from({ length: 7 }, () => signerOf(Keypair.random()));
const rejects = async (run: () => Promise<unknown>, code: number) => {
  const error = await run().then(() => null, (reason) => reason);
  assert(error instanceof KeepsiesError, `expected code ${code}, got ${error}`);
  assert.equal(error.code, code);
};
const kept = (wallet: Wallet, code: string) => {
  const asset = wallet.kept.find((asset) => asset.code === code);
  assert(asset, `${code} is not offered`);
  return asset;
};
const { XLM, CETES, TESOURO } = TOKENS;
const SUPPLY_COLLATERAL = 2;
const COLLECTION = { XLM: 100n, CETES: 300n, TESOURO: 40n, USTRY: 20n, EURC: 20n, PYUSD: 20n, BTC: 1n, ETH: 1n } satisfies Partial<Record<TokenCode, bigint>>;
const started = Date.now();
const log = (text: string) => console.log(`${((Date.now() - started) / 1000).toFixed(0).padStart(3)}s  ${text}`);

async function shopping() {
  let wallet = await getWallet(buyer.address);
  assert.equal(wallet.debt, 0n);
  assert.equal(kept(wallet, "CETES").free, 300n * UNIT);
  assert(spendable(wallet) > 5n * UNIT);
  log(`interest is ${(wallet.interest * 100).toFixed(3)}% a year`);
  const coffee = { payee: shop.address, amount: 5n * UNIT, order: newOrder() };
  assert.equal(await getReceipt(coffee), null);
  const lock = lockFor(wallet, kept(wallet, "CETES"), coffee.amount);
  log(`5 USDC needs ${Number(lock) / 1e7} CETES at ${Number(kept(wallet, "CETES").price) / 1e7} USD`);

  const first = await pay(buyer, coffee, CETES.contract, lock);
  const receipt = await getReceipt(coffee);
  assert.equal(receipt?.buyer, buyer.address);
  assert.equal(receipt?.locked, lock);
  assert.equal((await getWallet(shop.address)).dollars, 5n * UNIT);
  log(`shop has 5 USDC, tx ${first}`);

  wallet = await getWallet(buyer.address);
  const second = { ...coffee, amount: 2n * UNIT, order: newOrder() };
  await Promise.all([
    rejects(() => pay(buyer, coffee, CETES.contract, 0n), 2002),
    rejects(() => pay(buyer, second, CETES.contract, 0n), 2003),
    rejects(() => pay(buyer, second, XLM.contract, 0n), 2006),
  ]);
  log("double payment, over the limit and an asset that is not saved are all rejected");

  const other = await pay(buyer, second, TESOURO.contract, lockFor(wallet, kept(wallet, "TESOURO"), second.amount));
  log(`2 USDC against TESOURO, on top of the CETES debt, tx ${other}`);
  await send(treasury, [Operation.payment({ destination: buyer.address, asset: TOKENS.USDC.asset, amount: "8" })]);
  wallet = await getWallet(buyer.address);
  assert(wallet.debt >= 7n * UNIT && kept(wallet, "TESOURO").saved > 0n);
  const repaid = await repayAll(buyer);
  wallet = await getWallet(buyer.address);
  assert.equal(wallet.debt, 0n);
  assert(wallet.kept.every(({ saved }) => saved === 0n));
  const back = [kept(wallet, "CETES").free, kept(wallet, "TESOURO").free];
  assert(back[0] >= 300n * UNIT - 10n && back[1] >= 40n * UNIT - 10n, `back: ${back}`);
  log(`debt is 0 and ${Number(back[0]) / 1e7} CETES and ${Number(back[1]) / 1e7} TESOURO are back, tx ${repaid}`);
}

/** One wallet pays with every asset in turn, then repays once and has all of them back. */
async function payingWithEverything() {
  const codes = Object.keys(COLLECTION) as (keyof typeof COLLECTION)[];
  const before = await getWallet(collector.address);
  for (const code of codes) {
    const bill = { payee: kiosk.address, amount: UNIT, order: newOrder() };
    const wallet = await getWallet(collector.address);
    const alone = { ...wallet, collateralValue: 0n, debtValue: 0n };
    const lock = lockFor(alone, kept(wallet, code), bill.amount);
    if (code === codes[0]) await rejects(() => pay(collector, bill, TOKENS[code].contract, lock / 2n), 2003);
    const hash = await pay(collector, bill, TOKENS[code].contract, lock);
    assert.equal((await getReceipt(bill))?.locked, lock);
    log(`1 USDC against ${Number(lock) / 1e7} ${code}, tx ${hash}`);
  }
  assert.equal((await getWallet(kiosk.address)).dollars, BigInt(codes.length) * UNIT);
  const repaid = await repayAll(collector);
  const after = await getWallet(collector.address);
  assert.equal(after.debt, 0n);
  assert(after.kept.every(({ saved }) => saved === 0n));
  for (const code of codes) assert(kept(after, code).free >= kept(before, code).free - (code === "XLM" ? 2n * UNIT : 10n), `${code} is not back`);
  log(`all ${codes.length} assets are back after one repayment, tx ${repaid}`);
}

async function cashingOut() {
  const realFetch = globalThis.fetch;
  const transaction = { status: "pending_user_transfer_start", amount_in: "5.0000000", withdraw_anchor_account: anchor.address, withdraw_memo: Buffer.from(newOrder(), "hex").toString("base64"), withdraw_memo_type: "hash" };
  globalThis.fetch = async (input, init) =>
    String(input).startsWith("https://testanchor.stellar.org/sep24/transaction?") ? Response.json({ transaction }) : realFetch(input, init);
  const ticket = { id: newOrder(), token: "", url: "", amount: (5n * UNIT).toString() };
  await Promise.any([finishCashOut(person, ticket, XLM.contract), finishCashOut(person, ticket, XLM.contract)]);
  const sent = await finishCashOut(person, ticket, XLM.contract);
  assert.equal(await finishCashOut(person, ticket, XLM.contract), sent);
  assert.equal((await getWallet(anchor.address)).dollars, 5n * UNIT);
  const after = await getWallet(person.address);
  assert.equal(after.dollars, 20n * UNIT);
  assert(after.debt >= 5n * UNIT && after.debt < 6n * UNIT);
  log(`a cash-out tapped in two tabs and retried twice borrows and sends once, tx ${sent}`);
}

/** A wallet without dollars repays with a part of what it locked. No offer works twice, and nobody can change its amounts. */
async function sellingToRepay() {
  const wallet = await getWallet(holder.address);
  const bill = { payee: treasury.address, amount: 5n * UNIT, order: newOrder() };
  await pay(holder, bill, XLM.contract, lockFor(wallet, kept(wallet, "XLM"), bill.amount));
  const owing = await getWallet(holder.address);
  assert.equal(owing.dollars, 0n);
  const sales = saleFor(owing)!;
  const [offer, spare] = await Promise.all([1, 2].map(() => offerSale(treasury, holder.address, owing.debt, sales)));
  const changed = { ...offer, sells: offer.sells.map((sell) => ({ ...sell, amount: (BigInt(sell.amount) - 1n).toString() })) };
  await assert.rejects(acceptSale(holder, owing, changed), /Auth/);
  await send(treasury, [Operation.payment({ destination: holder.address, asset: CETES.asset, amount: "300" })]);
  const user = holder.address;
  await invoke(holder, BLEND_POOL, "submit", ...submitArgs(user, user, [[SUPPLY_COLLATERAL, CETES.contract, 300n * UNIT], [BLEND.withdrawCollateral, XLM.contract, 2n ** 86n]]));
  await rejects(() => acceptSale(holder, owing, offer), 1217);
  await invoke(holder, BLEND_POOL, "submit", ...submitArgs(user, user, [[SUPPLY_COLLATERAL, XLM.contract, kept(owing, "XLM").saved + 10n], [BLEND.withdrawCollateral, CETES.contract, 2n ** 86n]]));
  log("an offer fails when the asset was taken out before");
  const sold = await acceptSale(holder, owing, offer);
  await assert.rejects(acceptSale(holder, owing, offer), /Auth/);
  await rejects(() => acceptSale(holder, owing, spare), 1219);
  const after = await getWallet(holder.address);
  assert.equal(after.debt, 0n);
  const left = kept(owing, "XLM").saved - sales[0].amount;
  assert(kept(after, "XLM").saved >= left - 10n && kept(after, "XLM").saved <= left + 10n);
  await repayAll(holder);
  assert.equal(kept(await getWallet(holder.address), "XLM").saved, 0n);
  log(`${Number(sales[0].amount) / 1e7} XLM sold repays 5 USDC and unlocks the rest, tx ${sold}`);
}

assert.equal(await canReceiveDollars(shop.address), false);
await Promise.all([buyer, shop, person, anchor, collector, kiosk, holder].map(prepareWallet));
await prepareWallet(shop);
assert.equal(await canReceiveDollars(shop.address), true);
await send(treasury, [
  Operation.payment({ destination: buyer.address, asset: CETES.asset, amount: "300" }),
  Operation.payment({ destination: buyer.address, asset: TESOURO.asset, amount: "40" }),
  Operation.payment({ destination: person.address, asset: TOKENS.USDC.asset, amount: "20" }),
  Operation.payment({ destination: collector.address, asset: TOKENS.USDC.asset, amount: "9" }),
  ...Object.entries(COLLECTION).slice(1).map(([code, amount]) => Operation.payment({ destination: collector.address, asset: TOKENS[code as TokenCode].asset, amount: String(amount) })),
]);
log("seven new wallets are ready");
await Promise.all([shopping(), cashingOut(), payingWithEverything()]);
await sellingToRepay();
process.exit(0);
