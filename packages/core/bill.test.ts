import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair, Networks } from "@stellar/stellar-sdk";
import { billFromLink, billLink, newOrder, orderOf, readBill, readCode } from "./bill.ts";
import { TOKENS } from "./config.ts";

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

test("a scanned code gives a bill, an address or a clear reason", () => {
  const payee = Keypair.random().publicKey();
  const usdc = { asset_code: "USDC", asset_issuer: TOKENS.USDC.asset.getIssuer()! };
  const ask = (query: Record<string, string>) => readCode(`web+stellar:pay?${new URLSearchParams({ destination: payee, network_passphrase: Networks.TESTNET, ...query })}`);
  const reason = (code: ReturnType<typeof readCode>) => ("problem" in code ? code.problem : null);
  assert.deepEqual(readCode(` ${billLink("https://keepsies.test", bill)}\n`), { bill });
  assert.deepEqual(readCode(` ${payee}\n`), { request: { payee, amount: null, note: "" } });
  assert.deepEqual(ask({}), { request: { payee, amount: null, note: "" } });
  assert.deepEqual(ask({ ...usdc, amount: "5.25", msg: "Order 24 & tea" }), { request: { payee, amount: 52_500_000n, note: "Order 24 & tea" } });
  assert.deepEqual(ask(usdc), { request: { payee, amount: null, note: "" } });
  assert.deepEqual(readCode(`WEB+STELLAR:pay?destination=${payee}&network_passphrase=Test%20SDF%20Network%20%3B%20September%202015`), { request: { payee, amount: null, note: "" } });
  const others: Record<string, string>[] = [{ amount: "5" }, { asset_code: "USDC" }, { ...usdc, asset_issuer: payee }, { asset_code: "EURC", asset_issuer: usdc.asset_issuer, amount: "5" }];
  for (const query of others) assert.match(reason(ask(query))!, /another asset/, JSON.stringify(query));
  for (const amount of ["", "0", "-5", "5.001", "abc"]) assert.match(reason(ask({ ...usdc, amount }))!, /amount/, amount);
  for (const key of ["memo", "callback", "origin_domain", "signature"]) assert.match(reason(ask({ ...usdc, [key]: "1" }))!, /memo/, key);
  assert.match(reason(ask({ network_passphrase: Networks.PUBLIC }))!, /network/);
  assert.match(reason(readCode(`web+stellar:pay?destination=${payee}`))!, /network/);
  assert.match(reason(ask({ destination: "" }))!, /no Stellar address/);
  for (const text of ["", "hello", payee.toLowerCase(), `${payee}A`, "web+stellar:tx?xdr=AAAA", "https://keepsies.test/pay?to=x"]) assert.match(reason(readCode(text))!, /not a Keepsies bill/, text);
});
