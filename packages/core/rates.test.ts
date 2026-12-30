import assert from "node:assert/strict";
import { test } from "node:test";
import { UNIT } from "./config.ts";
import { MAX_TEXT } from "./bill.ts";
import { inDollars, localAmount, localText, noteRoom, noteWith, wrongNote } from "./rates.ts";

test("a price in local money reads the same with every way to write thousands", () => {
  for (const text of ["25000", "25.000", "25,000", " 25000 "]) assert.equal(localAmount(text, "IDR"), 25_000, text);
  assert.equal(localAmount("1.250.000", "IDR"), 1_250_000);
  for (const text of ["1,250.50", "1.250,50", "1250.5", "1250,50"]) assert.equal(localAmount(text, "MXN"), 1_250.5, text);
  assert.equal(localAmount("89,50", "EUR"), 89.5);
  assert.equal(localAmount("0.5", "EUR"), 0.5);
  for (const text of ["", "0", "0.000", "-5", "1e5", "1.25.000", "1.250.50", "0.125", "5.", "1234567890", "abc"]) assert.equal(localAmount(text, "MXN"), null, text);
  for (const text of ["25.00", "25,5", "25.000,50"]) assert.equal(localAmount(text, "IDR"), null, text);
});

test("the shop never gets less than its price, and an exact price stays exact", () => {
  assert.equal(inDollars(25_000, 18_471), (136n * UNIT) / 100n);
  assert.equal(inDollars(9.4, 0.94), 10n * UNIT);
  assert.equal(inDollars(199, 19.9), 10n * UNIT);
  assert.equal(inDollars(0.01, 18_471), UNIT / 100n);
  for (const [amount, perDollar] of [[25_000, 18_471], [89.5, 19.9059], [12.3, 5.6764], [7, 0.9401]]) {
    assert.ok((Number(inDollars(amount, perDollar)) / Number(UNIT)) * perDollar >= amount - 1e-6);
  }
});

test("a price that is too large for a bill is no price", () => {
  assert.equal(inDollars(99_999_999, 1), 99_999_999n * UNIT);
  assert.equal(inDollars(999_999_999, 0.94), null);
});

test("the local price always fits in the note of the bill", () => {
  assert.equal(noteWith("Kopi susu", "IDR 25,000"), "Kopi susu, IDR 25,000");
  assert.equal(noteWith("", "IDR 25,000"), "IDR 25,000");
  assert.equal(noteWith("Two coffees", ""), "Two coffees");
  const long = noteWith("x".repeat(MAX_TEXT), "IDR 25,000");
  assert.deepEqual([long.length, long.endsWith(", IDR 25,000")], [MAX_TEXT, true]);
  assert.equal(noteWith("x".repeat(noteRoom("IDR 25,000")), "IDR 25,000"), long);
});

test("a note that does not fit the dollars of the bill is found", () => {
  const fiat = { IDR: 18_471, EUR: 0.94 };
  const note = (amount: number, code: "IDR" | "EUR", rate = fiat[code]) => [noteWith("Kopi, susu", localText(code, amount)), inDollars(amount, rate)!] as const;
  for (const [amount, code] of [[25_000, "IDR"], [100, "IDR"], [1_250_000, "IDR"], [89.5, "EUR"], [0.01, "EUR"]] as const) assert.equal(wrongNote(...note(amount, code), fiat), null);
  assert.equal(wrongNote(...note(25_000, "IDR", 18_000), fiat), null);
  assert.deepEqual(wrongNote("Kopi susu, IDR 25,000", (136n * UNIT) / 10n, fiat), { says: "IDR 25,000", worth: "IDR 251,206" });
  for (const other of ["", "Two coffees", "Table 14", "IDR", "GBP 5", "Room ABC 12"]) assert.equal(wrongNote(other, UNIT, fiat), null, other);
});
