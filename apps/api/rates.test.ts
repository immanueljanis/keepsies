import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./app.ts";
import type { Db } from "./db.ts";
import { createRates, mustBeFresh } from "./rates.ts";

const say = (value: unknown) => async () => value as number;
const fail = () => Promise.reject(new Error("down"));

test("a source that fails or talks nonsense leaves out only its own number", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const rates = await createRates({
    fiat: { IDR: say(18_471), MXN: fail, BRL: say(0), EUR: say("0.94"), PHP: say(Number.NaN) },
    yields: { CETES: say(0.0534), TESOURO: say(9), USTRY: say(-0.01) },
    loan: fail,
  })();
  assert.deepEqual(rates, { fiat: { IDR: 18_471 }, yields: { CETES: 0.0534 }, loan: null });
  assert.equal(log.mock.callCount(), 7);
});

test("a source that hangs does not hold the others", async (t) => {
  t.mock.method(console, "error", () => {});
  const rates = await createRates({ fiat: { IDR: say(18_471), MXN: () => new Promise(() => {}) }, yields: {}, loan: say(0.07) }, 20)();
  assert.deepEqual(rates, { fiat: { IDR: 18_471 }, yields: {}, loan: 0.07 });
});

test("a short failure keeps the last good number, a long one does not", async (t) => {
  t.mock.method(console, "error", () => {});
  let [time, up] = [0, true];
  const read = createRates({ fiat: { IDR: () => (up ? Promise.resolve(18_471) : fail()) }, yields: {}, loan: fail }, 20, () => time);
  await read();
  [time, up] = [59 * 60_000, false];
  assert.deepEqual((await read()).fiat, { IDR: 18_471 });
  time = 60 * 60_000;
  assert.deepEqual((await read()).fiat, {});
});

test("a rate lasts over a long weekend, and no longer", () => {
  const thursday = Date.parse("2026-12-31");
  mustBeFresh(thursday, Date.parse("2027-01-04T15:30:00Z"));
  assert.throws(() => mustBeFresh(thursday, Date.parse("2027-01-06T00:00:01Z")), /too old/);
  assert.throws(() => mustBeFresh(Number.NaN), /too old/);
});

test("the rates need no wallet, and one visitor cannot ask without end", async () => {
  const rates = { fiat: { IDR: 18_471 }, yields: { CETES: 0.0534 }, loan: 0.07 };
  const app = createApp({} as Db, { rates: async () => rates });
  const response = await app.request("/api/rates");
  assert.deepEqual([response.status, await response.json()], [200, rates]);
  for (let i = 1; i < 60; i++) await app.request("/api/rates");
  assert.equal((await app.request("/api/rates")).status, 429);
});
