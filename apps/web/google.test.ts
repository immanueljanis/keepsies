import assert from "node:assert/strict";
import { test } from "node:test";

const shelf = () => {
  const items = new Map<string, string>();
  const methods = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key) };
  return new Proxy(methods, { ownKeys: () => [...items.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
};
Object.assign(globalThis, { window: new EventTarget(), localStorage: shelf(), sessionStorage: shelf() });
const { askGoogle, closeGoogle, giveUp, googleSigner, inTime, openGoogle, signOutGoogle, startOpening, takeClick } = await import("./lib/google.ts");

const saved = () => [localStorage.getItem("keepsies.google"), sessionStorage.getItem("keepsies.google-step")];
const sessionFor = (address: string) => ({ address, sign: async () => Buffer.from(address), signOut: async () => {} });

test("one click sends the person to Google once", () => {
  assert.equal(takeClick(), false);
  askGoogle();
  assert.deepEqual([takeClick(), takeClick()], [true, false]);
  assert.deepEqual(saved(), [null, "asked"]);
  closeGoogle(null);
});

test("a sign-in that takes too long ends, but a wallet that is open stays open", () => {
  for (const next of [() => {}, startOpening]) {
    askGoogle();
    next();
    giveUp("slow");
    assert.deepEqual(saved(), [null, null]);
  }
  askGoogle();
  startOpening();
  openGoogle(sessionFor("A"));
  giveUp("slow");
  assert.deepEqual(saved(), ["A", null]);
  assert.equal(takeClick(), false);
});

test("signing out forgets the person, also when Privy fails", async () => {
  localStorage.setItem("privy:token", "x");
  localStorage.setItem("keepsies.shop", "y");
  openGoogle({ ...sessionFor("A"), signOut: () => Promise.reject(new Error("offline")) });
  await signOutGoogle();
  assert.deepEqual([...saved(), localStorage.getItem("privy:token"), localStorage.getItem("keepsies.shop")], [null, null, null, "y"]);
});

test("a wallet that never answers does not keep the person waiting", async () => {
  await assert.rejects(inTime(new Promise(() => {}), 5), /did not answer/);
  assert.equal(await inTime(Promise.resolve(1), 5), 1);
});

test("a wallet signs only for its own address", async () => {
  openGoogle(sessionFor("A"));
  const late = googleSigner("B").signHash(new Uint8Array(32));
  openGoogle(sessionFor("B"));
  assert.equal(Buffer.from(await late).toString(), "B");
});
