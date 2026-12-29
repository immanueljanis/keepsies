import assert from "node:assert/strict";
import { test } from "node:test";
import { units } from "./lib/format.ts";

test("a small part of a coin never reads as zero", () => {
  assert.deepEqual([0, 0.0001412, 0.0044126, 0.5, 6.4412, 62.284, 1234.5].map(units), ["0", "0.000141", "0.00441", "0.5", "6.44", "62.28", "1,235"]);
});
