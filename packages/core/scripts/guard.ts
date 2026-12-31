import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { Keypair, Operation } from "@stellar/stellar-sdk";
import { newOrder } from "../bill.ts";
import { KeepsiesError, balanceOf, getWallet, pay, prepareWallet, send, type Signer } from "../chain.ts";
import { GUARD, MOST_LENT_BPS, TOKENS, UNIT, type TokenCode } from "../config.ts";
import { lockFor, type Wallet } from "../position.ts";
import { STOPPED, TOO_EARLY, protect, roundOf, signProtection, stopProtection } from "../protection.ts";

const signerOf = (key: Keypair): Signer => ({ address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) });
const treasury = signerOf(Keypair.fromSecret(execFileSync("stellar", ["keys", "secret", "keepsies-treasury"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()));
/** `helper` is a buyer of its own, so that both parts run at the same time. */
const [owner, collector, helper] = Array.from({ length: 3 }, () => signerOf(Keypair.random()));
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
const started = Date.now();
const log = (text: string) => console.log(`${((Date.now() - started) / 1000).toFixed(0).padStart(3)}s  ${text}`);
const XLM = TOKENS.XLM.contract;
/** Everything but XLM, which each wallet has. CETES and TESOURO are scarce. */
const COLLECTION = { CETES: "20", TESOURO: "5", USTRY: "2", EURC: "2", PYUSD: "2", BTC: "0.0001", ETH: "0.002" } satisfies Partial<Record<TokenCode, string>>;

async function lockAndPay(signer: Signer, code: string, amount: bigint) {
  const wallet = await getWallet(signer.address);
  const alone = { ...wallet, collateralValue: 0n, debtValue: 0n };
  await pay(signer, { payee: treasury.address, amount, order: newOrder() }, kept(wallet, code).contract, lockFor(alone, kept(wallet, code), amount));
}

async function isEmpty() {
  for (const { contract } of Object.values(TOKENS)) assert(!(await balanceOf(contract, GUARD)), "the guard kept something");
}

/** The permission of a price that did not fall, a changed one, one of somebody else, a used one and a stopped one all fail. */
async function onePermission() {
  await lockAndPay(owner, "XLM", 5n * UNIT);
  assert.equal((await getWallet(owner.address)).limitBps, BigInt(MOST_LENT_BPS));
  const terms = { at: 5_000, round: 0, assets: [XLM] };
  const permission = await signProtection(owner, terms);
  await rejects(() => protect(helper, permission), TOO_EARLY);
  await assert.rejects(protect(helper, { ...permission, at: 1 }), /Auth/);
  const stranger = await signProtection(collector, { ...terms, at: 1 });
  await assert.rejects(protect(helper, { ...stranger, owner: owner.address }), /Auth/);
  log("too early, changed and signed by somebody else are all rejected");

  const before = await getWallet(owner.address);
  const due = await signProtection(owner, { ...terms, at: 1 });
  const hash = await protect(helper, due);
  const after = await getWallet(owner.address);
  assert.deepEqual([after.debt, kept(after, "XLM").saved], [0n, 0n]);
  const back = kept(after, "XLM").free - kept(before, "XLM").free;
  log(`5 USDC repaid, ${Number(back) / 1e7} of ${Number(kept(before, "XLM").saved) / 1e7} XLM came back, tx ${hash}`);
  await assert.rejects(protect(helper, due), /Auth/);
  await rejects(() => protect(helper, permission), STOPPED);

  await lockAndPay(owner, "XLM", 5n * UNIT);
  const next = await signProtection(owner, { ...terms, at: 1, round: await roundOf(owner.address) });
  const stopped = await stopProtection(owner);
  await rejects(() => protect(helper, next), STOPPED);
  log(`the owner stopped the next one, tx ${stopped}`);
}

/** The heaviest call: a wallet that locked all eight assets. */
async function allAssets() {
  const codes = ["XLM", ...Object.keys(COLLECTION)];
  for (const code of codes) await lockAndPay(collector, code, UNIT / 10n);
  const before = await getWallet(collector.address);
  const permission = await signProtection(collector, { at: 1, round: 0, assets: codes.map((code) => kept(before, code).contract) });
  const hash = await protect(treasury, permission);
  const after = await getWallet(collector.address);
  assert.equal(after.debt, 0n);
  assert(after.kept.every(({ saved }) => saved === 0n));
  log(`all ${codes.length} assets are out after one call, tx ${hash}`);
}

await Promise.all([owner, collector, helper].map(prepareWallet));
await send(treasury, [
  Operation.payment({ destination: helper.address, asset: TOKENS.USDC.asset, amount: "110" }),
  ...Object.entries(COLLECTION).map(([code, amount]) => Operation.payment({ destination: collector.address, asset: TOKENS[code as TokenCode].asset, amount })),
]);
log("three new wallets are ready");
await Promise.all([allAssets(), onePermission()]);
await isEmpty();
process.exit(0);
