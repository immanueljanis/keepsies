import assert from "node:assert/strict";
import { test } from "node:test";
import { dollars, parseAmount, shortAddress, toText, units } from "./money.ts";

test("typed amounts become whole units", () => {
  assert.equal(parseAmount("5"), 50_000_000n);
  assert.equal(parseAmount(" 5,25 "), 52_500_000n);
  assert.equal(parseAmount("0.0000001"), 1n);
  for (const text of ["", "0", "0.00", "-1", "1.23456789", "1e3", "5.", "1,000", "1,000.00", "abc"]) assert.equal(parseAmount(text), null, text);
});

test("amounts are shown and sent without losing units", () => {
  assert.equal(dollars(1_502_000_000n), "$150.20");
  assert.equal(units(1_570_000_000n), "157");
  assert.equal(units(455_000_000n), "45.50");
  assert.equal(units(45_500_000_000_000_000_000n, 18), "45.50");
  assert.equal(toText(50_000_001n), "5.0000001");
  assert.equal(shortAddress("GBBD47IFFLA5"), "GBBD…FLA5");
});
