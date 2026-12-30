import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { TOKENS, UNIT } from "@keepsies/core/config.ts";
import type { Wallet } from "@keepsies/core/position.ts";
import { createApp } from "./app.ts";
import type { Db } from "./db.ts";
import { Refusal } from "./errors.ts";
import { within } from "./limits.ts";
import { salesOf } from "./sales.ts";

const XLM = { contract: TOKENS.XLM.contract, code: "XLM", decimals: 7, price: 1_000_000n, free: 0n, saved: 5_000n * UNIT, weight: 0.96, canLock: true };
const owing = (dollars: bigint, saved = XLM.saved): Wallet => ({
  kept: [{ ...XLM, saved }], dollars: 0n, debt: dollars * UNIT, collateralValue: saved / 10n, debtValue: dollars * UNIT, limitBps: 3_000n, interest: 0,
});
const refusal = (wallet: Wallet, stock = 1_000n * UNIT) => {
  try {
    return salesOf(wallet, stock).length;
  } catch (error) {
    return error instanceof Refusal && error.code;
  }
};

test("our test wallet buys only for a debt that it can and may repay", () => {
  assert.equal(refusal(owing(5n)), 1);
  assert.equal(refusal(owing(100n)), 1);
  assert.equal(refusal(owing(101n)), "INVALID_INPUT");
  assert.equal(refusal(owing(0n)), "INVALID_INPUT");
  assert.equal(refusal(owing(5n, 49n * UNIT)), "INVALID_INPUT");
  assert.equal(refusal(owing(5n), 5n * UNIT), "UPSTREAM_ERROR");
});

test("one person gets five offers an hour, and an offer that could not be made does not count", async () => {
  const db: Db = { query: async () => ({ rows: [] }), transaction: (run) => run(db) };
  let works = true;
  const offer = { buyer: "G", repay: "1", sells: [], permit: "" };
  const app = createApp(db, {
    buy: (_, reserve) =>
      within(reserve, async () => {
        if (!works) throw new Refusal("UPSTREAM_ERROR", "Try again.");
        return offer;
      }),
  });
  const ask = async (body: unknown = { address: Keypair.random().publicKey() }) => {
    const response = await app.request("/api/sales", { method: "POST", body: JSON.stringify(body) });
    return [response.status, ((await response.json()) as { error?: { code: string } }).error?.code];
  };
  for (const body of [{}, { address: "G" }, { address: 5 }, null]) assert.deepEqual(await ask(body), [400, "INVALID_INPUT"]);
  works = false;
  assert.deepEqual(await ask(), [502, "UPSTREAM_ERROR"]);
  works = true;
  for (let i = 0; i < 5; i += 1) assert.deepEqual(await ask(), [200, undefined]);
  assert.deepEqual(await ask(), [429, "TOO_MANY_REQUESTS"]);
});
