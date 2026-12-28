import assert from "node:assert/strict";
import { test } from "node:test";
import { Account, Keypair, nativeToScVal, type Transaction, type xdr } from "@stellar/stellar-sdk";
import { newOrder } from "./bill.ts";
import { KeepsiesError, checkPayee, pay, server, withdrawAll } from "./chain.ts";
import { TOKENS, UNIT } from "./config.ts";

const [buyer, shop] = [Keypair.random().publicKey(), Keypair.random().publicKey()];
const refusal = (run: Promise<unknown>) => run.then(() => null, (reason) => (reason instanceof KeepsiesError ? reason.message : Promise.reject(reason)));

test("an address that needs a memo or has no USDC is refused before any money moves", async (context) => {
  let memo: string | null = null;
  let balance: { result: { retval: unknown } } | { error: string } = { result: { retval: nativeToScVal(0n, { type: "i128" }) } };
  context.mock.method(server, "getLedgerEntries", async (key: xdr.LedgerKey) => {
    assert.deepEqual(JSON.parse(JSON.stringify(key)), { data: { account_id: shop, data_name: "config.memo_required" } });
    return { entries: memo === null ? [] : [{ val: { type: "data", data: { dataValue: { value: Buffer.from(memo) } } } }] };
  });
  context.mock.method(server, "simulateTransaction", async () => balance);
  const signHash = context.mock.fn(async () => new Uint8Array(64));
  const getAccount = context.mock.method(server, "getAccount", async () => {
    throw new KeepsiesError("reached the payment", null);
  });
  const payTo = (payee: string) => refusal(pay({ address: buyer, signHash }, { payee, amount: UNIT, order: newOrder() }, TOKENS.XLM.contract, UNIT));

  assert.equal(await refusal(checkPayee(shop)), null);
  assert.equal(await payTo(shop), "reached the payment");
  memo = "0";
  assert.equal(await refusal(checkPayee(shop)), null);
  memo = "1";
  assert.match((await refusal(checkPayee(shop)))!, /needs a memo/);
  assert.match((await payTo(shop))!, /needs a memo/);
  const issuer = TOKENS.USDC.asset.getIssuer()!;
  assert.match((await refusal(checkPayee(issuer)))!, /are lost/);
  assert.match((await payTo(issuer))!, /are lost/);
  assert.equal(getAccount.mock.callCount(), 1);
  assert.equal(await payTo(buyer), "reached the payment");
  assert.equal(signHash.mock.callCount(), 0);
  memo = null;
  balance = { error: "HostError: Error(Contract, #13)" };
  assert.match((await refusal(checkPayee(shop)))!, /Turn on USDC/);
});

test("a withdrawal sends the whole balance once and never to a wrong address", async (context) => {
  const key = Keypair.random();
  const signer = { address: key.publicKey(), signHash: async (hash: Uint8Array) => key.sign(Buffer.from(hash)) };
  let dollars = 125_000_001n;
  let entries: unknown[] = [{ val: { type: "data", data: { dataValue: { value: Buffer.from("1") } } } }];
  const sent: Transaction[] = [];
  context.mock.method(server, "getLedgerEntries", async () => ({ entries }));
  context.mock.method(server, "simulateTransaction", async (tx: Transaction) => {
    const asksOwn = JSON.stringify(tx.operations[0]).includes(signer.address);
    return { result: { retval: nativeToScVal(asksOwn ? dollars : 999n, { type: "i128" }) } };
  });
  context.mock.method(server, "getAccount", async () => new Account(signer.address, "7"));
  let lost = false;
  const asked: string[] = [];
  context.mock.method(server, "sendTransaction", async (tx: Transaction) => {
    sent.push(tx);
    if (lost) throw new Error("timeout");
    return { status: "PENDING", hash: "done" };
  });
  context.mock.method(server, "getTransaction", async (hash: string) => (asked.push(hash), (dollars = 0n), { status: "SUCCESS" }));

  assert.match((await refusal(withdrawAll(signer, signer.address)))!, /this wallet/);
  assert.match((await refusal(withdrawAll(signer, "GABC")))!, /not a Stellar address/);
  assert.match((await refusal(withdrawAll(signer, shop)))!, /needs a memo/);
  entries = [];
  assert.equal(sent.length, 0);
  assert.deepEqual(await withdrawAll(signer, shop), { hash: "done", amount: 125_000_001n });
  assert.equal(sent[0].sequence, "8");
  assert.match((await refusal(withdrawAll(signer, shop)))!, /nothing to withdraw/);
  assert.equal(sent.length, 1);
  const [operation] = sent[0].operations;
  assert(operation.type === "payment");
  assert.deepEqual([operation.destination, operation.amount, operation.asset.equals(TOKENS.USDC.asset), sent[0].operations.length], [shop, "12.5000001", true, 1]);

  dollars = UNIT;
  lost = true;
  const answer = await withdrawAll(signer, shop);
  assert.equal(answer.hash, Buffer.from(sent[1].hash()).toString("hex"));
  assert.deepEqual([asked[1], answer.amount, sent.length], [answer.hash, UNIT, 2]);
});
