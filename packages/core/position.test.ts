import assert from "node:assert/strict";
import { test } from "node:test";
import { TOKENS, UNIT } from "./config.ts";
import {
  available, borrowRate, canLock, keepOptions, keepingWinsBy, lockFor, missingToRepay, safety, saleFor, spendable, unsold, valueOf, weightOf,
  type Kept, type Reserve, type Wallet,
} from "./position.ts";

const asset = (change: Partial<Kept> = {}): Kept => ({ contract: "C", code: "CETES", decimals: 7, price: 500_000n, free: 0n, saved: 0n, weight: 0.96, canLock: true, ...change });
const xlm = (change: Partial<Kept> = {}) => asset({ contract: TOKENS.XLM.contract, code: "XLM", price: 1_000_000n, free: 1_005n * UNIT, ...change });
const wallet = (change: Partial<Wallet> = {}): Wallet => ({
  kept: [xlm(), asset({ free: 100n * UNIT })], dollars: 0n, debt: 0n, collateralValue: 0n, debtValue: 0n, limitBps: 3_000n, interest: 0, ...change,
});
const reserve = (c_factor: number, enabled = true, l_factor = 5_000_000): Reserve => ({
  config: { enabled, c_factor, l_factor, r_base: 50_000, r_one: 500_000, r_two: 1_000_000, r_three: 10_000_000, util: 9_000_000 },
  data: { b_rate: 1_001_119_511_721n, b_supply: 10_355_321_852_849n, d_rate: 1_002_986_912_563n, d_supply: 692_862_946_271n, ir_mod: 1_000_000n },
});
const allows = (state: Wallet, lockValue: bigint, amount: bigint) => (state.debtValue + amount) * 10_000n <= (state.collateralValue + lockValue) * state.limitBps;

test("a lock covers the payment, with a margin and any earlier shortfall", () => {
  const fresh = wallet();
  const lock = lockFor(fresh, xlm(), 5n * UNIT);
  assert.equal(lock, 1_716_666_670n);
  assert(allows(fresh, (lock * 1_000_000n) / UNIT, 5n * UNIT));
  const short = wallet({ collateralValue: 20n * UNIT, debtValue: 10n * UNIT });
  const more = lockFor(short, xlm(), 5n * UNIT);
  assert(more > lock);
  assert(allows(short, (more * 1_000_000n) / UNIT, 5n * UNIT));
});

test("an asset with other decimals locks the same value", () => {
  const [seven, eighteen] = [asset(), asset({ decimals: 18 })];
  const [a, b] = [lockFor(wallet(), seven, 5n * UNIT), lockFor(wallet(), eighteen, 5n * UNIT)];
  assert.equal(valueOf(seven, a), valueOf(eighteen, b));
  assert.equal(b, a * 10n ** 11n);
  assert(allows(wallet(), valueOf(eighteen, b), 5n * UNIT));
});

test("the XLM that Stellar holds back for all tokens stays free, with room for fees, and other assets are fully free", () => {
  const heldBack = (BigInt(Object.keys(TOKENS).length - 1 + 2) * UNIT) / 2n;
  const kept = 1_005n * UNIT - available(xlm());
  assert.equal(kept, 7n * UNIT);
  assert(kept >= heldBack + UNIT, `Stellar holds back ${heldBack}`);
  assert.equal(available(xlm({ free: UNIT })), 0n);
  assert.equal(available(asset({ free: UNIT })), UNIT);
  assert.equal(spendable(wallet({ kept: [xlm({ free: UNIT })] })), 0n);
});

test("only assets that can fall by half before a sale can be locked", () => {
  const can = (c_factor: number, enabled = true) => canLock(reserve(c_factor, enabled), weightOf(reserve(c_factor), reserve(0, true, 9_500_000)), 3_000n);
  assert.equal(weightOf(reserve(9_000_000), reserve(0, true, 9_800_000)).toFixed(3), "0.882");
  assert.deepEqual([can(9_000_000), can(7_500_000), can(6_000_000), can(0), can(9_000_000, false)], [true, true, false, false, false]);
});

test("options say which asset is enough and leave out what cannot be locked", () => {
  const options = keepOptions(wallet({ kept: [xlm(), asset({ free: 100n * UNIT }), asset({ code: "AQUA", canLock: false, free: 9_999_999n * UNIT })] }), 5n * UNIT);
  assert.deepEqual(options.map(({ asset, enough }) => [asset.code, enough]), [["XLM", true], ["CETES", false]]);
  assert.equal(options[0].fall.toFixed(3), (1 - 3_000 / 10_300 / 0.96).toFixed(3));
  const later = keepOptions(wallet({ kept: [xlm({ saved: 1_000n * UNIT })], collateralValue: 100n * UNIT, debtValue: 25n * UNIT }), 5n * UNIT);
  assert.equal(later[0].fall.toFixed(3), (1 - 30 / (0.96 * (100 + Number(later[0].value) / 1e7))).toFixed(3));
  assert.equal(spendable(wallet({ kept: [asset({ canLock: false, free: 9_999n * UNIT })] })), 0n);
});

test("the spendable amount fits one asset and one cent more does not", () => {
  const states = [
    wallet(),
    wallet({ collateralValue: 20n * UNIT, debtValue: 10n * UNIT }),
    wallet({ collateralValue: 500n * UNIT, debtValue: 1n * UNIT }),
  ];
  for (const state of states) {
    const most = spendable(state);
    assert(most > 0n);
    assert.equal(most % (UNIT / 100n), 0n);
    assert(keepOptions(state, most).some(({ enough }) => enough));
    assert(!keepOptions(state, most + UNIT / 100n).some(({ enough }) => enough));
  }
  assert.equal(spendable(wallet({ debtValue: 40n * UNIT })), 0n);
});

test("repaying needs the debt and a small margin", () => {
  assert.equal(missingToRepay(wallet()), 0n);
  assert.equal(missingToRepay(wallet({ debt: 5n * UNIT, dollars: 5n * UNIT })), UNIT / 100n);
  assert.equal(missingToRepay(wallet({ debt: 5n * UNIT, dollars: 6n * UNIT })), 0n);
});

test("a sale covers the debt, from the largest asset down, and leaves the rest", () => {
  const held = [xlm({ saved: 157n * UNIT }), asset({ saved: 400n * UNIT }), asset({ code: "BTC", contract: "B" })];
  const sold = (debt: bigint, kept = held) => saleFor(wallet({ kept, debt }))?.map(({ asset, amount }) => [asset.code, amount]);
  assert.deepEqual(sold(5n * UNIT), [["CETES", 100n * UNIT]]);
  assert.deepEqual(sold(5n * UNIT + 1n), [["CETES", 100n * UNIT + 20n]]);
  assert.deepEqual(sold(20n * UNIT), [["CETES", 400n * UNIT]]);
  assert.deepEqual(sold(30n * UNIT), [["CETES", 400n * UNIT], ["XLM", 100n * UNIT]]);
  assert.equal(sold(36n * UNIT), undefined);
  assert.deepEqual(sold(0n), []);
  assert.deepEqual(sold(5n * UNIT, [asset({ saved: 10n ** 21n, decimals: 18 })]), [["CETES", 10n ** 20n]]);
});

test("safety is how far the price can fall before a sale", () => {
  const at = (debtValue: bigint) => safety(wallet({ kept: [asset({ price: UNIT, saved: 100n * UNIT, weight: 0.9 })], collateralValue: 100n * UNIT, debtValue: debtValue * UNIT }));
  assert.deepEqual([at(36n), at(37n), at(58n), at(59n), at(95n)].map(({ level }) => level), ["safe", "watch", "watch", "risk", "risk"]);
  assert.deepEqual([at(45n).percent, at(45n).fall, at(95n).fall], [45, 0.5, 0]);
  assert.deepEqual(safety(wallet()), { level: "safe", percent: 0, fall: 1 });
});

test("interest matches the growth measured on the test pool", () => {
  const pool = reserve(9_800_000);
  const measured = ((1_002_986_916_169 - 1_002_986_912_563) / 1_002_986_912_563 / 130) * 31_536_000;
  assert(Math.abs(borrowRate(pool) - measured) < 0.000005, `${borrowRate(pool)} against ${measured}`);
  const at = (d_supply: bigint) => borrowRate({ ...pool, data: { ...pool.data, b_rate: 1n, d_rate: 1n, b_supply: 100n, d_supply, ir_mod: 10_000_000n } });
  assert.deepEqual([at(0n), at(90n), at(95n), at(100n)].map((rate) => Number(rate.toFixed(6))), [0.005, 0.055, 0.155, 1.155]);
});

test("keeping wins only when the price gain beats the interest", () => {
  assert.equal(unsold(5n * UNIT, 1_100_000n), 454_545_454n);
  assert.equal(unsold(5n * UNIT, 1_000_000n, 18), 50n * 10n ** 18n);
  assert.equal(keepingWinsBy(5, 0.11, 0.15, 0.08, 0.25).toFixed(2), "1.72");
  assert.equal(keepingWinsBy(5, 0.11, 0.11, 0.08, 0.25).toFixed(2), "-0.10");
});
