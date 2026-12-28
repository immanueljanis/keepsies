import assert from "node:assert/strict";
import { test } from "node:test";
import { billFromLink, billLink, newOrder, orderOf, readBill } from "./bill.ts";

const bill = { payee: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5", amount: 50_000_000n, order: newOrder(), shop: "Kopi & Senja", note: "Two coffees" };
const paramsOf = (link: string) => Object.fromEntries(new URL(link).searchParams);
const params = paramsOf(billLink("https://keepsies.test", bill));

test("a bill survives the trip through its link", () => {
  assert.deepEqual(readBill(params), bill);
  assert.deepEqual(billFromLink(` ${billLink("https://keepsies.test", bill)}\n`), bill);
  for (const text of ["", "hello", "https://keepsies.test/pay", "https://keepsies.test/pay?to=x"]) assert.equal(billFromLink(text), null, text);
});

test("a bill link with a wrong payee, amount or order is refused", () => {
  const wrong = [
    { to: "GABC" }, { to: "" }, { amount: "0" }, { amount: "-5" }, { amount: "1.5" }, { amount: "1" }, { amount: "50000001" }, { amount: "1e9" }, { amount: "1".repeat(16) },
    { order: "ab" }, { order: bill.order.toUpperCase().replace(/^./, "G") }, { to: [bill.payee, bill.payee] },
  ];
  for (const change of wrong) assert.equal(readBill({ ...params, ...change }), null, JSON.stringify(change));
  assert.equal(readBill({}), null);
});

test("long shop text is cut and orders are 32 bytes", () => {
  assert.equal(readBill({ ...params, shop: "x".repeat(500) })?.shop.length, 40);
  assert.match(newOrder(), /^[0-9a-f]{64}$/);
  assert.notEqual(newOrder(), newOrder());
  assert.equal(orderOf("a"), orderOf("a"));
  assert.notEqual(orderOf("a"), orderOf("b"));
});
