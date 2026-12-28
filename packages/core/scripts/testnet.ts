import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Keypair, Operation } from "@stellar/stellar-sdk";
import { newOrder } from "../bill.ts";
import { finishCashOut } from "../cashout.ts";
import { KeepsiesError, canReceiveDollars, getReceipt, getWallet, pay, prepareWallet, repayAll, send, type Signer } from "../chain.ts";
import { TOKENS, UNIT } from "../config.ts";
import { lockFor, spendable, type Wallet } from "../position.ts";

const signerOf = (key: Keypair): Signer => ({ address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) });
const treasury = signerOf(Keypair.fromSecret(execFileSync("stellar", ["keys", "secret", "keepsies-treasury"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()));
const [buyer, shop, person, anchor] = Array.from({ length: 4 }, () => signerOf(Keypair.random()));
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

assert.equal(await canReceiveDollars(shop.address), false);
await Promise.all([buyer, shop, person, anchor].map(prepareWallet));
await prepareWallet(shop);
assert.equal(await canReceiveDollars(shop.address), true);
await send(treasury, [
  Operation.payment({ destination: buyer.address, asset: CETES.asset, amount: "300" }),
  Operation.payment({ destination: buyer.address, asset: TESOURO.asset, amount: "40" }),
  Operation.payment({ destination: person.address, asset: TOKENS.USDC.asset, amount: "20" }),
]);
log("four new wallets are ready");
await Promise.all([shopping(), cashingOut()]);
process.exit(0);
