import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { newOrder } from "@keepsies/core/bill.ts";
import { createApp } from "./app.ts";
import type { Db } from "./db.ts";
import { Refusal } from "./errors.ts";
import { within, type Reserve } from "./limits.ts";
import type { Sent, TokenRequest } from "./test-tokens.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const SECRET = "web";
const GIFT = [{ asset: "CETES", amount: "300.0000000" }];
const db: Db = { query: async () => ({ rows: [] }), transaction: (run) => run(db) };

let clock = 0;
let given = 0;
let giveTokens: (request: TokenRequest, reserve: Reserve) => Promise<Sent>;
let app: ReturnType<typeof createApp>;
beforeEach(() => {
  clock = 1_000_000;
  given = 0;
  giveTokens = (_, reserve) =>
    within(reserve, async () => {
      given += 1;
      return GIFT;
    });
  app = createApp(db, { giveTokens: (...given) => giveTokens(...given), webSecret: SECRET, now: () => clock });
});

const newAddress = () => Keypair.random().publicKey();
const post = (path: string, client: string, body: unknown, secret = SECRET) =>
  app.request(path, { method: "POST", headers: { "x-client-ip": client, "x-web-secret": secret }, body: JSON.stringify(body) });
const ask = (client: string, kind = "assets") => post("/api/test-tokens", client, { address: newAddress(), kind });
const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string; message: string } }).error;

test("one person gets test tokens three times an hour, also with new wallets", async () => {
  for (let i = 0; i < 3; i += 1) assert.equal((await ask("1.1.1.1")).status, 200);
  const refused = await ask("1.1.1.1");
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get("Retry-After"), "3600");
  assert.deepEqual(await errorOf(refused), { code: "TOO_MANY_REQUESTS", message: "You already got test tokens. Try again in 60 minutes." });
  assert.equal((await ask("2.2.2.2")).status, 200);
  clock += HOUR;
  assert.equal((await ask("1.1.1.1")).status, 200);
});

test("many requests at the same time do not pass the limit", async () => {
  const answers = await Promise.all(Array.from({ length: 12 }, () => ask("1.1.1.1")));
  assert.equal(answers.filter(({ status }) => status === 200).length, 3);
  assert.equal(given, 3);
});

test("everybody together gets eight gifts of each kind a day", async () => {
  const answers = await Promise.all(Array.from({ length: 20 }, (_, i) => ask(`1.1.1.${i}`)));
  assert.equal(answers.filter(({ status }) => status === 200).length, 8);
  for (let i = 0; i < 4; i += 1) assert.match((await errorOf(await ask("9.9.9.9"))).message, /for today are gone\. Try again in 24 hours/);
  assert.equal((await ask("9.9.9.9", "dollars")).status, 200);
  clock += 24 * HOUR;
  assert.equal((await ask("9.9.9.9")).status, 200);
});

test("one person cannot take the gifts of the whole day by waiting", async () => {
  const statuses = [];
  for (let hour = 0; hour < 24; hour += 1) {
    for (let i = 0; i < 3; i += 1) statuses.push((await ask("1.1.1.1")).status);
    clock += HOUR;
  }
  assert.equal(statuses.filter((status) => status === 200).length, 4);
  assert.equal((await ask("1.1.1.1")).status, 200);
});

test("a gift that fails, or sends nothing, does not count", async () => {
  const send = giveTokens;
  giveTokens = async () => [];
  for (let i = 0; i < 9; i += 1) assert.equal((await ask("1.1.1.1")).status, 200);
  giveTokens = (_, reserve) => within(reserve, () => Promise.reject(new Refusal("UPSTREAM_ERROR", "down")));
  for (let i = 0; i < 9; i += 1) assert.equal((await ask("1.1.1.1")).status, 502);
  giveTokens = send;
  for (let i = 0; i < 3; i += 1) assert.equal((await ask("1.1.1.1")).status, 200);
  assert.equal((await ask("1.1.1.1")).status, 429);
});

test("bills, tries and history have a limit for each minute", async () => {
  const bill = () => post("/api/bills", "1.1.1.1", { to: newAddress(), amount: "50000000", order: newOrder(), shop: "Kopi Senja", note: "" });
  const statuses = async (count: number, run: () => Response | Promise<Response>) => (await Promise.all(Array.from({ length: count }, run))).map(({ status }) => status);
  assert.deepEqual(await statuses(31, bill), [...Array(30).fill(204), 429]);
  assert.deepEqual(await statuses(31, () => post("/api/test-tokens", "1.1.1.1", {})), [...Array(30).fill(400), 429]);
  const history = () => app.request("/api/history", { headers: { "x-client-ip": "1.1.1.1", "x-web-secret": SECRET } });
  assert.deepEqual(await statuses(301, history), [...Array(300).fill(401), 429]);
  clock += MINUTE;
  assert.deepEqual(await statuses(1, bill), [204]);
});

test("only the website can call the API, so nobody can invent an address", async () => {
  for (const secret of ["", "wrong"]) assert.equal((await post("/api/test-tokens", "3.3.3.3", {}, secret)).status, 403);
  assert.equal((await app.request("/health")).status, 200);
  app = createApp(db, { giveTokens, now: () => clock });
  for (let i = 0; i < 3; i += 1) assert.equal((await ask(`4.4.4.${i}`)).status, 200);
  assert.equal((await ask("4.4.4.9")).status, 429);
});
