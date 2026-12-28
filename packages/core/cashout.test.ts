import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair, Transaction, nativeToScVal } from "@stellar/stellar-sdk";
import { finishCashOut, memoIn, stepOf } from "./cashout.ts";
import { server } from "./chain.ts";
import { PASSPHRASE, TOKENS, UNIT } from "./config.ts";

test("every anchor status maps to one step", () => {
  const steps = ["incomplete", "pending_user_transfer_start", "pending_anchor", "completed", "refunded", "expired", "error"].map(stepOf);
  assert.deepEqual(steps, ["form", "send", "waiting", "done", "stopped", "stopped", "stopped"]);
});

test("a memo is read from an id, a text, a hash or nothing", () => {
  const bytes = new Uint8Array(32).fill(7);
  assert.deepEqual([{ to_muxed_id: 4242n }, { to_muxed_id: "abc" }, { to_muxed_id: bytes }, {}, 5n].map(memoIn), ["4242", "abc", Buffer.from(bytes).toString("base64"), null, null]);
});

test("a retried cash-out sends only when it was not sent before and the dollars are still there", async (context) => {
  const key = Keypair.random();
  const signer = { address: key.publicKey(), signHash: async (hash: Uint8Array) => key.sign(Buffer.from(hash)) };
  const anchor = Keypair.random().publicKey();
  const transaction = { status: "pending_user_transfer_start", amount_in: "5", withdraw_anchor_account: anchor, withdraw_memo: "4242", withdraw_memo_type: "id" };
  const cashOut = { id: "one", token: "", url: "", amount: (5n * UNIT).toString() };
  const finish = async ({ memo = 0n, dollars = 5n * UNIT, hoursAgo = 1 }) => {
    const receipt = { buyer: signer.address, paid_at: BigInt(Math.floor(Date.now() / 1000 - hoursAgo * 3_600)) };
    const answers = [receipt, dollars].map((value) => ({ result: { retval: nativeToScVal(value) } }));
    const sent: Transaction[] = [];
    context.mock.method(globalThis, "fetch", async () => Response.json({ transaction }));
    context.mock.method(server, "simulateTransaction", async () => answers.shift());
    context.mock.method(server, "getLedgerEntries", async () => ({ latestLedger: 20_000, entries: [{ val: { type: "account", value: { seqNum: 7n } } }] }));
    context.mock.method(server, "getEvents", async () => ({ latestLedger: 20_000, events: [{ txHash: "earlier", value: nativeToScVal({ amount: 5n, to_muxed_id: memo }) }] }));
    context.mock.method(server, "sendTransaction", async (tx: Transaction) => (sent.push(tx), { status: "PENDING", hash: "new" }));
    context.mock.method(server, "getTransaction", async () => ({ status: "SUCCESS" }));
    const result = await finishCashOut(signer, cashOut, TOKENS.XLM.contract).catch((error: Error) => error.message);
    return { result, sent };
  };
  assert.deepEqual(await finish({ memo: 4242n }), { result: "earlier", sent: [] });
  const fresh = await finish({});
  assert.equal(fresh.result, "new");
  assert.deepEqual(fresh.sent.map(({ sequence, networkPassphrase }) => [sequence, networkPassphrase]), [["8", PASSPHRASE]]);
  assert.deepEqual(await finish({ dollars: UNIT }), { result: "These dollars were already used. Start a new cash-out.", sent: [] });
  assert.match((await finish({ hoursAgo: 9 })).result ?? "", /too old/);
});
