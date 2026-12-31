import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { server } from "./chain.ts";
import { TOKENS, UNIT } from "./config.ts";
import type { Kept, Wallet } from "./position.ts";
import { covers, fallUntil, levels, salesAfter, signProtection, termsFor, validUntil } from "./protection.ts";

const assetOf = (code: "XLM" | "CETES", saved: bigint, price = 1_000_000n): Kept => ({ contract: TOKENS[code].contract, code, decimals: 7, price, free: 0n, saved: saved * UNIT, weight: 0.95, canLock: true });
const walletOf = (debt: bigint, ...kept: Kept[]): Wallet => {
  const collateralValue = kept.reduce((sum, { saved, price }) => sum + (saved * price) / UNIT, 0n);
  return { kept, dollars: 0n, debt: debt * UNIT, collateralValue, debtValue: debt * UNIT, limitBps: 3_000n, interest: 0 };
};

test("a permission says until when it works, and only for its own terms and owner", async (t) => {
  t.mock.method(server, "getLatestLedger", async () => ({ sequence: 1_000 }));
  const key = Keypair.random();
  const signed = await signProtection({ address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) }, { at: 5_000, round: 2, assets: [TOKENS.XLM.contract] });
  assert.equal(validUntil(signed), 2_938_600);
  for (const change of [{ at: 4_999 }, { round: 3 }, { assets: [TOKENS.BTC.contract] }, { assets: [] }, { owner: Keypair.random().publicKey() }, { permit: "AAAA" }]) assert.equal(validUntil({ ...signed, ...change }), null, JSON.stringify(change));
});

test("every level is between what Keepsies lends and what the pool allows", () => {
  assert.deepEqual(levels(walletOf(5n, assetOf("XLM", 170n))), [0.2, 0.35, 0.5]);
  for (const locked of [5_000n, 500n, 170n, 100n, 70n, 60n, 56n]) {
    const wallet = walletOf(5n, assetOf("XLM", locked));
    assert(levels(wallet).length > 0, `${locked}`);
    for (const fall of levels(wallet)) {
      const { at } = termsFor(wallet, fall, 0);
      assert(at > 3_000 && at > (50_000 * 10) / Number(locked) && at < 9_500, `${locked} ${fall} ${at}`);
      assert(Math.abs(fallUntil(wallet, at) - fall) < 0.001);
    }
  }
  assert.deepEqual(levels(walletOf(5n, assetOf("XLM", 53n))), []);
});

test("it sells the largest asset first and never lists one that is not locked", () => {
  const wallet = walletOf(5n, assetOf("XLM", 60n), assetOf("CETES", 200n, 600_000n), { ...assetOf("XLM", 0n), contract: TOKENS.BTC.contract });
  assert.deepEqual(termsFor(wallet, 0.5, 4), { at: Math.ceil((50_000_000 * 10_000) / 180_000_000 / 0.5), round: 4, assets: [TOKENS.CETES.contract, TOKENS.XLM.contract] });
});

test("a sale at half the price needs twice as much", () => {
  const wallet = walletOf(5n, assetOf("XLM", 170n));
  assert.deepEqual([0, 0.5].map((fall) => salesAfter(wallet, fall).map(({ amount }) => amount)), [[50n * UNIT], [100n * UNIT]]);
});

test("it covers a loan as long as the listed assets are still locked and pay for it", () => {
  const [xlm, bond] = [assetOf("XLM", 170n), assetOf("CETES", 300n, 600_000n)];
  const terms = (...assets: string[]) => ({ at: 5_000, round: 0, assets });
  const [X, C] = [xlm.contract, bond.contract];
  assert.equal(covers(terms(X), walletOf(5n, xlm)), true);
  assert.equal(covers(terms(X, C), walletOf(5n, xlm, bond)), true);
  assert.equal(covers(terms(X), walletOf(5n, xlm, { ...bond, saved: 10n * UNIT })), true, "an asset that was locked later stays out of it");
  assert.equal(covers(terms(X), walletOf(5n, xlm, bond)), false, "at that level the listed asset is worth less than the debt");
  assert.equal(covers(terms(X, C), walletOf(5n, xlm, { ...bond, saved: 0n })), false);
  const large = assetOf("XLM", 5_000n);
  assert.deepEqual([99n, 100n].map((debt) => covers(terms(X), walletOf(debt, large))), [true, false]);
});
