import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { Keypair } from "@stellar/stellar-sdk";
import { newOrder } from "@keepsies/core/bill.ts";
import { BLEND_POOL, TOKENS, TREASURY, UNIT } from "@keepsies/core/config.ts";
import { signIn, type HistoryPage } from "@keepsies/core/history.ts";
import { createApp } from "./app.ts";
import { applySchema, type Db } from "./db.ts";
import { sync, type Chain, type ChainEvent } from "./indexer.ts";

const USDC = TOKENS.USDC.contract;
const CETES = TOKENS.CETES.contract;
const walletOf = () => {
  const key = Keypair.random();
  return { address: key.publicKey(), signHash: async (hash: Uint8Array) => key.sign(Buffer.from(hash)) };
};
const [buyer, shop, stranger] = [walletOf(), walletOf(), walletOf()];
const idOf = (ledger: number, event = 0) => `${(BigInt(ledger) << 32n).toString().padStart(19, "0")}-${String(event).padStart(10, "0")}`;
const eventOf = (ledger: number, name: string, topics: unknown[], value: unknown, event = 0): ChainEvent => ({
  id: idOf(ledger, event), hash: `hash${ledger}`, at: new Date(ledger * 1000).toISOString(), name, topics, value,
});
const paid = (ledger: number, payee: string, order: string, from = buyer.address) =>
  eventOf(ledger, "paid", [payee, Buffer.from(order, "hex"), 5n * UNIT], { buyer: from });

const readFrom: (string | null)[] = [];
const chainOf = (events: ChainEvent[], change: Partial<Chain> = {}): Chain => ({
  events: async (cursor) => {
    readFrom.push(cursor);
    return { events, cursor: idOf(9_000), done: true };
  },
  receipt: async ({ amount }) => ({ buyer: buyer.address, kept: CETES, locked: 296n * UNIT, amount, price: 581_000n, paid_at: 1n }),
  token: async (contract) => ({ code: contract === USDC ? "USDC" : "CETES", decimals: 7 }),
  ...change,
});

const postgres = new PGlite();
const db = postgres as unknown as Db;
let app: ReturnType<typeof createApp>;
before(async () => {
  await applySchema(db);
  await applySchema(db);
});
after(() => postgres.close());
beforeEach(async () => {
  await db.query("TRUNCATE bills, payments, repayments, progress");
  app = createApp(db);
});

const post = (path: string, body: unknown) => app.request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
const billOf = (order: string, change = {}) => ({ to: shop.address, amount: String(5n * UNIT), order, shop: "Kopi Senja", note: "Two coffees", ...change });
const historyOf = async (signer: typeof buyer, query = "") =>
  (await (await app.request(`/api/history${query}`, { headers: { Authorization: await signIn(signer) } })).json()) as HistoryPage;
const codeOf = async (response: Response) => [response.status, ((await response.json()) as { error: { code: string } }).error.code];

test("a payment shows for the buyer and for the shop, with the shop's own words", async () => {
  const order = newOrder();
  assert.equal((await post("/api/bills", billOf(order))).status, 204);
  await sync(db, chainOf([paid(10, shop.address, order)]));
  const [bought] = (await historyOf(buyer)).items;
  assert.deepEqual(bought, {
    id: idOf(10), hash: "hash10", at: "1970-01-01T00:00:10.000Z", kind: "paid", amount: "50000000",
    kept: { code: "CETES", decimals: 7, amount: "2960000000", price: "581000" }, returned: [], sold: [], party: shop.address, shop: "Kopi Senja", note: "Two coffees",
  });
  const [sold] = (await historyOf(shop)).items;
  assert.deepEqual([sold.kind, sold.party, sold.note, sold.kept], ["received", buyer.address, "Two coffees", null]);
  assert.deepEqual((await historyOf(stranger)).items, []);
});

test("a bill keeps its first words and nobody can name a payment afterwards", async () => {
  const [named, unnamed] = [newOrder(), newOrder()];
  await post("/api/bills", billOf(named));
  await post("/api/bills", billOf(named, { shop: "Fake shop" }));
  await sync(db, chainOf([paid(10, shop.address, named), paid(11, shop.address, unnamed)]));
  await post("/api/bills", billOf(unnamed, { shop: "Fake shop" }));
  assert.deepEqual((await historyOf(buyer)).items.map((item) => item.shop), [null, "Kopi Senja"]);
});

test("reading the same events again changes nothing", async () => {
  const chain = chainOf([paid(10, shop.address, newOrder()), eventOf(20, "repay", [USDC, buyer.address], [5n * UNIT, 1n])]);
  await sync(db, chain);
  const before = await historyOf(buyer);
  await sync(db, chain);
  assert.equal(before.items.length, 2);
  assert.deepEqual(await historyOf(buyer), before);
});

test("a repayment is one line with everything that came back", async () => {
  await sync(db, chainOf([
    paid(10, shop.address, newOrder()),
    eventOf(20, "repay", [USDC, buyer.address], [50_010_000n, 1n]),
    eventOf(20, "withdraw_collateral", [CETES, buyer.address], [296n * UNIT, 1n], 1),
    eventOf(20, "withdraw_collateral", [CETES, buyer.address], [10n * UNIT, 1n], 2),
    eventOf(21, "repay", [CETES, buyer.address], [1n, 1n]),
    eventOf(22, "supply", [USDC, buyer.address], [1n, 1n]),
  ]));
  const [repaid, ...rest] = (await historyOf(buyer)).items;
  assert.deepEqual([repaid.kind, repaid.amount, repaid.id, repaid.returned.map(({ amount }) => amount)], ["repaid", "50010000", idOf(20), ["3060000000"]]);
  assert.deepEqual(rest.map(({ kind }) => kind), ["paid"]);
});

test("a database from before the sales learns the new kind, once", async () => {
  const old = new PGlite();
  await old.query("CREATE TABLE repayments (id text COLLATE \"C\" PRIMARY KEY, hash text NOT NULL, at timestamptz NOT NULL, owner text NOT NULL, kind text NOT NULL CHECK (kind IN ('repaid', 'returned')), asset_code text NOT NULL, asset_decimals integer NOT NULL, amount numeric(39) NOT NULL)");
  await old.query("INSERT INTO repayments VALUES ('1', 'h', now(), 'G', 'returned', 'XLM', 7, 1)");
  await applySchema(old as unknown as Db);
  await applySchema(old as unknown as Db);
  await old.query("UPDATE repayments SET kind = 'sold'");
  const { rows } = await old.query("SELECT conname FROM pg_constraint WHERE conrelid = 'repayments'::regclass AND contype = 'c'");
  assert.deepEqual(rows, [{ conname: "repayments_kinds" }]);
  await old.query("UPDATE repayments SET kind = 'protected'");
  await old.close();
});

test("a repayment by sale says what was sold, and the rest that comes back is its own line", async () => {
  const change = (ledger: number, to: string) => eventOf(ledger, "transfer", [BLEND_POOL, to, "USDC"], 1n, 9);
  const sale = [
    paid(10, TREASURY, newOrder()),
    change(10, TREASURY),
    eventOf(20, "repay", [USDC, buyer.address], [5n * UNIT, 1n]),
    eventOf(20, "withdraw_collateral", [CETES, buyer.address], [90n * UNIT - 10n, 1n], 1),
    eventOf(20, "withdraw_collateral", [CETES, buyer.address], [10n, 1n], 2),
    change(20, TREASURY),
    eventOf(21, "withdraw_collateral", [CETES, buyer.address], [206n * UNIT, 1n]),
    eventOf(22, "withdraw_collateral", [CETES, buyer.address], [7n * UNIT, 1n]),
    change(22, buyer.address),
  ];
  await sync(db, chainOf(sale.slice(0, 4)));
  await sync(db, chainOf(sale.slice(4)));
  await sync(db, chainOf(sale));
  const lines = (await historyOf(buyer)).items.map(({ kind, amount, returned, sold }) => [kind, amount, returned.map((asset) => asset.amount), sold.map((asset) => asset.amount)]);
  assert.deepEqual(lines, [
    ["repaid", "0", ["70000000"], []],
    ["repaid", "0", ["2060000000"], []],
    ["repaid", "50000000", [], ["900000000"]],
    ["paid", "50000000", [], []],
  ]);
});

test("a database that only knows sales learns about Auto-protect", async () => {
  const old = new PGlite();
  await applySchema(old as unknown as Db);
  await old.query("ALTER TABLE repayments DROP CONSTRAINT repayments_kinds, ADD CONSTRAINT repayments_kinds CHECK (kind IN ('repaid', 'returned', 'sold'))");
  await applySchema(old as unknown as Db);
  await old.query("INSERT INTO repayments VALUES ('1', 'h', now(), 'G', 'protected', 'XLM', 7, 1)");
  await old.close();
});

test("Auto-protect is one line with what was sold and what came back, also when it is read twice", async () => {
  const run = [
    paid(10, shop.address, newOrder()),
    eventOf(20, "repay", [USDC, buyer.address], [5n * UNIT, 1n]),
    eventOf(20, "withdraw_collateral", [CETES, buyer.address], [296n * UNIT, 1n], 1),
    eventOf(20, "sold", [buyer.address, CETES], { amount: 90n * UNIT }, 2),
    eventOf(20, "sold", [stranger.address, CETES], { amount: 1n }, 3),
  ];
  const lines = async () => (await historyOf(buyer)).items.map(({ kind, amount, returned, sold }) => [kind, amount, returned.map((asset) => asset.amount), sold.map((asset) => asset.amount)]);
  const expected = [["protected", "50000000", ["2060000000"], ["900000000"]], ["paid", "50000000", [], []]];
  await sync(db, chainOf(run.slice(0, 3)));
  await sync(db, chainOf(run.slice(3)));
  assert.deepEqual(await lines(), expected);
  await sync(db, chainOf(run));
  assert.deepEqual(await lines(), expected);
});

test("Auto-protect that sells all of an asset gives none of it back", async () => {
  await sync(db, chainOf([
    paid(10, shop.address, newOrder()),
    eventOf(20, "repay", [USDC, buyer.address], [5n * UNIT, 1n]),
    eventOf(20, "withdraw_collateral", [CETES, buyer.address], [90n * UNIT, 1n], 1),
    eventOf(20, "sold", [buyer.address, CETES], { amount: 90n * UNIT }, 2),
  ]));
  const [item] = (await historyOf(buyer)).items;
  assert.deepEqual([item.returned, item.sold.length], [[], 1]);
});

test("other users of the lending pool are not stored", async () => {
  await sync(db, chainOf([eventOf(20, "repay", [USDC, stranger.address], [1n, 1n])]));
  assert.deepEqual((await db.query("SELECT * FROM repayments")).rows, []);
});

test("a cash-out is a payment to yourself", async () => {
  await sync(db, chainOf([paid(10, buyer.address, newOrder())]));
  assert.deepEqual((await historyOf(buyer)).items.map(({ kind, party }) => [kind, party]), [["cash_out", null]]);
});

test("a page that fails halfway is read again from the same place", async () => {
  const events = [paid(10, shop.address, newOrder()), paid(11, shop.address, newOrder())];
  let calls = 0;
  const failing = chainOf(events, { receipt: async (bill) => (++calls === 2 ? null : chainOf([]).receipt(bill)) });
  await assert.rejects(sync(db, failing).then(() => null));
  assert.deepEqual([(await db.query("SELECT * FROM payments")).rows, (await db.query("SELECT * FROM progress")).rows], [[], []]);
  await sync(db, chainOf(events));
  assert.equal((await historyOf(buyer)).items.length, 2);
  await sync(db, chainOf([]));
  assert.deepEqual(readFrom.slice(-3), [null, null, idOf(9_000)]);
});

test("the reading place never moves back", async () => {
  const at = (ledger: number) => chainOf([], { events: async () => ({ events: [], cursor: idOf(ledger), done: true }) });
  for (const ledger of [500, 400, 600, 100]) await sync(db, at(ledger));
  assert.deepEqual((await db.query("SELECT cursor FROM progress")).rows, [{ cursor: idOf(600) }]);
});

test("a long history comes in pages without gaps or repeats", async () => {
  const events = Array.from({ length: 45 }, (_, n) => (n % 3 === 2 ? eventOf(100 + n, "repay", [USDC, buyer.address], [1n, 1n]) : paid(100 + n, shop.address, newOrder())));
  await sync(db, chainOf(events));
  const seen: string[] = [];
  let next: string | null = "";
  while (next !== null) {
    const page: HistoryPage = await historyOf(buyer, next && `?before=${next}`);
    seen.push(...page.items.map(({ id }) => id));
    next = page.next;
  }
  assert.deepEqual(seen, events.map(({ id }) => id).reverse());
});

test("wrong requests get a clear refusal", async () => {
  const old = await signIn(buyer, Date.now() - 600_000);
  assert.deepEqual(await codeOf(await app.request("/api/history")), [401, "NOT_SIGNED_IN"]);
  assert.deepEqual(await codeOf(await app.request("/api/history", { headers: { Authorization: old } })), [401, "NOT_SIGNED_IN"]);
  assert.deepEqual(await codeOf(await app.request("/api/history?before=x", { headers: { Authorization: await signIn(buyer) } })), [400, "INVALID_INPUT"]);
  for (const body of ["", "null", "[]", {}, billOf("ab"), billOf(newOrder(), { amount: "1" }), billOf(newOrder(), { note: "x".repeat(5_000) })]) {
    assert.deepEqual(await codeOf(await post("/api/bills", body)), [400, "INVALID_INPUT"], JSON.stringify(body).slice(0, 80));
  }
  assert.deepEqual(await codeOf(await app.request("/api/nothing")), [404, "NOT_FOUND"]);
  assert.equal((await post("/api/bills", billOf(newOrder(), { shop: "a\0b" }))).status, 204);
});

test("a database that is down gives a clear answer", async () => {
  app = createApp({ query: () => Promise.reject(new Error("down")), transaction: () => Promise.reject(new Error("down")) });
  assert.deepEqual(await codeOf(await post("/api/bills", billOf(newOrder()))), [503, "UNAVAILABLE"]);
  assert.deepEqual(await codeOf(await app.request("/api/history", { headers: { Authorization: await signIn(buyer) } })), [503, "UNAVAILABLE"]);
});
