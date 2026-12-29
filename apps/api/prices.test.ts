import assert from "node:assert/strict";
import { test } from "node:test";
import { mainnetPrices, type Price } from "./prices.ts";

const NOW = 1_800_000_000_000;
const seconds = BigInt(NOW / 1000);
const quotes = (change: Record<string, Price | null> = {}) => async (code: string) =>
  ({ XLM: { price: 11_046_000_000_000n, timestamp: seconds - 300n }, BTC: { price: 4_866_000_000_000_000_000n, timestamp: seconds - 7_200n }, ...change })[code] ?? null;

test("prices keep the order of the oracle, count in 7 decimals and carry the time of the oldest one", async () => {
  assert.deepEqual(await mainnetPrices(["BTC", "XLM"], quotes(), NOW), { prices: [486_600_000_000n, 1_104_600n], timestamp: seconds - 7_200n });
});

test("one missing, empty or old price refuses them all", async () => {
  for (const bad of [null, { price: 0n, timestamp: seconds }, { price: 9_999_999n, timestamp: seconds }, { price: 10n ** 14n, timestamp: seconds - 43_201n }]) {
    await assert.rejects(mainnetPrices(["XLM", "BTC"], quotes({ BTC: bad }), NOW).then(() => null), /no fresh mainnet price for BTC/);
  }
});
