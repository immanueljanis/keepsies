import assert from "node:assert/strict";
import { test } from "node:test";
import { UNIT } from "@keepsies/core/config.ts";
import { Refusal } from "./errors.ts";
import { chooseGifts } from "./test-tokens.ts";

const cetes = { asset: "CETES" as const, free: 0n as bigint | null, saved: 0n, stock: 1_000n * UNIT };
const btc = { asset: "BTC" as const, free: 0n as bigint | null, saved: 0n, stock: UNIT };
const codes = (...assets: Parameters<typeof chooseGifts>[0]) => chooseGifts(assets).map(({ asset }) => asset);
const refusal = (...assets: Parameters<typeof chooseGifts>[0]) => {
  try {
    return codes(...assets);
  } catch (error) {
    return error instanceof Refusal && error.code;
  }
};

test("a wallet gets only the assets that it has none of", () => {
  assert.deepEqual(codes(cetes, btc), ["CETES", "BTC"]);
  assert.deepEqual(codes({ ...cetes, free: 1n }, btc), ["BTC"]);
  assert.deepEqual(codes(cetes, { ...btc, saved: 1n }), ["CETES"]);
  assert.deepEqual(codes({ ...cetes, free: 1n }, { ...btc, saved: 1n }), []);
});

test("an asset that ran out does not stop the others, and nobody is left without an answer", () => {
  assert.deepEqual(codes({ ...cetes, stock: 149n * UNIT }, btc), ["BTC"]);
  assert.equal(refusal({ ...cetes, stock: 0n }), "UPSTREAM_ERROR");
  assert.equal(refusal({ ...cetes, free: null }, btc), "WALLET_NOT_READY");
});
