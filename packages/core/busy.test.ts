import assert from "node:assert/strict";
import { test } from "node:test";
import { whenFree } from "./chain.ts";

const busy = { code: -32004, message: "preflight queue full; retry later" };
const failing = (times: number, error: unknown) => {
  let calls = 0;
  const ask = async () => {
    calls += 1;
    if (calls <= times) throw error;
    return calls;
  };
  return { ask, calls: () => calls };
};

test("a busy server is asked again, and a real failure is not", async () => {
  assert.equal(await whenFree(failing(2, busy).ask, [0, 0]), 3);
  const always = failing(9, busy);
  assert.equal(await whenFree(always.ask, [0, 0]).catch((error) => error), busy);
  assert.equal(always.calls(), 3);
  const broken = failing(9, new Error("down"));
  assert.equal(await whenFree(broken.ask, [0, 0]).then(() => null, (error) => error.message), "down");
  assert.equal(broken.calls(), 1);
});
