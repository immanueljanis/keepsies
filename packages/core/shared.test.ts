import assert from "node:assert/strict";
import { test } from "node:test";
import { shared } from "./shared.ts";

test("one answer serves everybody for a minute, and a failure is asked again", async () => {
  let asked = 0;
  const ask = async () => ++asked;
  assert.deepEqual(await Promise.all([shared("price", ask, 0), shared("price", ask, 59_999)]), [1, 1]);
  assert.equal(await shared("other", ask, 0), 2);
  assert.equal(await shared("price", ask, 60_000), 3);
  const failed = await shared("down", () => Promise.reject(new Error("down")), 0).then(() => "answered", () => "failed");
  assert.deepEqual([failed, await shared("down", ask, 1)], ["failed", 4]);
});
