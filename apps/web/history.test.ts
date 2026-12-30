import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { signedInAs } from "@keepsies/core/history.ts";
import { proofOf } from "./lib/history.ts";

test("one proof serves many reads, a new one comes in time, and a failure is not kept", async (t) => {
  t.after(() => mock.timers.reset());
  mock.timers.enable({ apis: ["Date"], now: 1_800_000_000_000 });
  const key = Keypair.random();
  let signatures = 0;
  let broken = true;
  const signer = {
    address: key.publicKey(),
    signHash: async (hash: Uint8Array) => {
      signatures += 1;
      if (broken) throw new Error("offline");
      return key.sign(Buffer.from(hash));
    },
  };
  await assert.rejects(proofOf(signer), /offline/);
  broken = false;
  const first = await proofOf(signer);
  assert.equal(await proofOf(signer), first);
  assert.equal(signatures, 2);
  mock.timers.tick(119_000);
  assert.equal(signedInAs(await proofOf(signer), Date.now()), key.publicKey());
  assert.equal(signatures, 2);
  mock.timers.tick(2_000);
  assert.notEqual(await proofOf(signer), first);
});
