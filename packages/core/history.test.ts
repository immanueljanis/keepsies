import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { signIn, signedInAs } from "./history.ts";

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
