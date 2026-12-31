import assert from "node:assert/strict";
import { after, before, beforeEach, test, type TestContext } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { Keypair } from "@stellar/stellar-sdk";
import { server } from "@keepsies/core/chain.ts";
import { TOKENS } from "@keepsies/core/config.ts";
import { signIn } from "@keepsies/core/history.ts";
import { signProtection, type Protection } from "@keepsies/core/protection.ts";
import { createApp } from "./app.ts";
import { applySchema, type Db } from "./db.ts";
import { Refusal } from "./errors.ts";
import { protectAll, type Watched } from "./protection.ts";

const NOW = 1_000_000;
const walletOf = () => {
  const key = Keypair.random();
  return { address: key.publicKey(), signHash: async (hash: Uint8Array) => key.sign(Buffer.from(hash)) };
};
const ALL = Object.values(TOKENS).filter(({ contract }) => contract !== TOKENS.USDC.contract).map(({ contract }) => contract);
const postgres = new PGlite();
const db = postgres as unknown as Db;
before(() => applySchema(db));
after(() => postgres.close());
beforeEach(async () => {
  await db.query("TRUNCATE protections");
});

const sign = (t: TestContext, signer: ReturnType<typeof walletOf>, terms = {}) => {
  t.mock.method(server, "getLatestLedger", async () => ({ sequence: NOW }));
  return signProtection(signer, { at: 5_000, round: 0, assets: [TOKENS.XLM.contract], ...terms });
};
const appWith = (protect: (protection: Protection) => Promise<string | null>) => {
  const app = createApp(db, { protect });
  return {
    turnOn: async (body: unknown) => {
      const response = await app.request("/api/protection", { method: "POST", body: JSON.stringify(body) });
      const answer = (await response.json()) as { error?: { code: string } };
      return [response.status, answer.error?.code ?? answer];
    },
    terms: async (signer: ReturnType<typeof walletOf>) => {
      const response = await app.request("/api/protection", { headers: { Authorization: await signIn(signer) } });
      return ((await response.json()) as { terms: unknown }).terms;
    },
    read: () => app.request("/api/protection"),
  };
};
const early = async () => null;

test("a permission for a price that did not fall is kept, and only its owner sees it", async (t) => {
  const [owner, stranger] = [walletOf(), walletOf()];
  const { turnOn, terms, read } = appWith(early);
  assert.deepEqual(await turnOn(await sign(t, owner, { assets: ALL })), [200, { on: true }]);
  assert.deepEqual(await terms(owner), { at: 5_000, round: 0, assets: ALL });
  assert.equal(await terms(stranger), null);
  assert.equal((await read()).status, 401);
  assert.deepEqual(await turnOn(await sign(t, owner, { at: 6_000 })), [200, { on: true }]);
  assert.deepEqual(await terms(owner), { at: 6_000, round: 0, assets: [TOKENS.XLM.contract] });
});

test("a permission that is due sells at once and is not kept", async (t) => {
  const owner = walletOf();
  const { turnOn, terms } = appWith(async () => "hash");
  assert.deepEqual(await turnOn(await sign(t, owner)), [200, { on: false, hash: "hash" }]);
  assert.equal(await terms(owner), null);
});

test("terms that the owner did not sign are refused before anything is sent", async (t) => {
  const [owner, stranger] = [walletOf(), walletOf()];
  let sent = 0;
  const { turnOn } = appWith(async () => String((sent += 1)));
  const good = await sign(t, owner);
  const bad = [{ at: 1 }, { at: 0 }, { at: 10_001 }, { at: "5000" }, { round: 1 }, { round: -1 }, { assets: [] }, { assets: [TOKENS.BTC.contract] }, { assets: ["C"] }, { assets: "C" }, { owner: stranger.address }, { owner: "G" }, { permit: "AAAA" }, { permit: 5 }];
  for (const change of bad) assert.deepEqual(await turnOn({ ...good, ...change }), [400, "INVALID_INPUT"], JSON.stringify(change));
  assert.equal(sent, 0);
});

test("a permission that Stellar refuses is not kept", async (t) => {
  const owner = walletOf();
  const { turnOn, terms } = appWith(() => Promise.reject(new Refusal("UPSTREAM_ERROR", "no")));
  assert.deepEqual(await turnOn(await sign(t, owner)), [502, "UPSTREAM_ERROR"]);
  assert.equal(await terms(owner), null);
});

test("a level that a new payment could reach is not kept, but it can sell at once", async (t) => {
  const owner = walletOf();
  const { turnOn, terms } = appWith(early);
  for (const at of [1, 3_000]) assert.deepEqual(await turnOn(await sign(t, owner, { at })), [400, "INVALID_INPUT"]);
  assert.equal(await terms(owner), null);
  assert.deepEqual(await turnOn(await sign(t, owner, { at: 3_001 })), [200, { on: true }]);
  assert.deepEqual(await appWith(async () => "hash").turnOn(await sign(t, owner, { at: 1 })), [200, { on: false, hash: "hash" }]);
});

test("the watch uses only what is due, ends what is over, and one failure does not stop the others", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "log", () => {});
  const [due, waiting, stopped, broken] = [walletOf(), walletOf(), walletOf(), walletOf()];
  const { turnOn, terms } = appWith(early);
  for (const signer of [due, waiting, stopped, broken]) await turnOn(await sign(t, signer));
  const used: string[] = [];
  const chain: Watched = {
    ledger: async () => NOW,
    isDue: async ({ owner }) => owner !== waiting.address,
    round: async (owner) => (owner === stopped.address ? 1 : 0),
    use: async ({ owner }) => {
      if (owner === broken.address) throw new Error("the network is down");
      used.push(owner);
      return "hash";
    },
  };
  await protectAll(db, chain);
  await protectAll(db, chain);
  assert.deepEqual(used, [due.address]);
  const left = await Promise.all([due, waiting, stopped, broken].map(async (signer) => (await terms(signer)) !== null));
  assert.deepEqual(left, [false, true, false, true]);
});

test("a permission that is too old for Stellar is forgotten", async (t) => {
  const owner = walletOf();
  const { turnOn, terms } = appWith(early);
  await turnOn(await sign(t, owner));
  const chain = (ledger: number): Watched => ({ ledger: async () => ledger, isDue: async () => false, round: async () => 0, use: early });
  await protectAll(db, chain(NOW + 2_937_600));
  assert.notEqual(await terms(owner), null);
  await protectAll(db, chain(NOW + 2_937_601));
  assert.equal(await terms(owner), null);
});

test("one person can turn it on ten times an hour", async (t) => {
  const { turnOn } = appWith(early);
  const permission = await sign(t, walletOf());
  for (let i = 0; i < 10; i += 1) assert.equal((await turnOn(permission))[0], 200);
  assert.deepEqual(await turnOn(permission), [429, "TOO_MANY_REQUESTS"]);
});
