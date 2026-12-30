import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { joinHistory, signIn, signedInAs, stillKept, type HistoryItem, type HistoryPage } from "./history.ts";

const NOW = 1_800_000_000_000;
const signerOf = (key: Keypair) => ({ address: key.publicKey(), signHash: async (hash: Uint8Array) => key.sign(Buffer.from(hash)) });

test("only the owner of an address can sign in, for five minutes", async () => {
  const [owner, stranger] = [Keypair.random(), Keypair.random()];
  const header = await signIn(signerOf(owner), NOW);
  assert.equal(signedInAs(header, NOW), owner.publicKey());
  assert.equal(signedInAs(header, NOW + 299_000), owner.publicKey());
  assert.equal(signedInAs(header, NOW + 301_000), null);
  assert.equal(signedInAs(header, NOW - 301_000), null);
  assert.equal(signedInAs(header.replace(String(NOW), String(NOW + 1)), NOW), null);
  assert.equal(signedInAs(await signIn({ ...signerOf(stranger), address: owner.publicKey() }, NOW), NOW), null);
  for (const text of [undefined, "", "Keepsies", `Keepsies ${"G".repeat(56)}.${NOW}.${"0".repeat(128)}`, `${header}0`]) assert.equal(signedInAs(text, NOW), null, text);
});

test("a payment is no longer kept after a later sale of its asset", () => {
  const asset = (code: string) => ({ code, decimals: 7, amount: "1", price: "1" });
  const line = (id: string, kept: string | null, ...sold: string[]) => ({ id, kept: kept ? asset(kept) : null, sold: sold.map(asset) }) as unknown as HistoryItem;
  const items = [line("5", "XLM"), line("4", null, "XLM"), line("3", "XLM"), line("2", "CETES"), line("1", "XLM")];
  assert.deepEqual(stillKept(items).map(({ id }) => id), ["5", "2"]);
});

test("an open history stays complete while new entries arrive", () => {
  const pageOf = (from: number, to: number): HistoryPage => {
    const items = Array.from({ length: from - to + 1 }, (_, n) => ({ id: String(from - n) }) as HistoryItem).slice(0, 20);
    return { items, next: from - to + 1 > 20 ? items[19].id : null };
  };
  const shown = (page: HistoryPage) => [page.items[0]?.id, page.items.at(-1)?.id, page.items.length, page.next];
  const empty: HistoryPage = { items: [], next: null };
  const first = joinHistory(empty, pageOf(50, 1));
  assert.deepEqual(shown(first), ["50", "31", 20, "31"]);
  const more = joinHistory(first, pageOf(30, 1), "31");
  assert.deepEqual(shown(more), ["50", "11", 40, "11"]);
  assert.equal(joinHistory(more, pageOf(30, 1), "31"), more);
  assert.deepEqual(shown(joinHistory(more, pageOf(55, 1))), ["55", "11", 45, "11"]);
  assert.deepEqual(shown(joinHistory(more, pageOf(90, 1))), ["90", "71", 20, "71"]);
  assert.deepEqual(shown(joinHistory(pageOf(19, 1), pageOf(24, 1))), ["24", "1", 24, null]);
  assert.deepEqual(shown(joinHistory(empty, pageOf(5, 1))), ["5", "1", 5, null]);
});
