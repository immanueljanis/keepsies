import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair, nativeToScVal, type xdr } from "@stellar/stellar-sdk";
import { newOrder } from "./bill.ts";
import { KeepsiesError, checkPayee, pay, server } from "./chain.ts";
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
