import { MAX_TEXT } from "./bill.ts";
import { CENT, toNumber } from "./money.ts";

export interface Rates {
  /** How much local money one dollar is, for each currency with a fresh rate. */
  fiat: Record<string, number>;
  /** What a bond pays in a year, as a share of its value. */
  yields: Record<string, number>;
  /** The yearly interest of a dollar loan on the largest open Blend pool of mainnet, as a share. */
  loan: number | null;
}

const MOST_CENTS = 99_999_999 * 100;
const ENGLISH = /^[1-9]\d{0,2}(,\d{3})+(\.\d{1,2})?$/;
const EUROPEAN = /^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/;
const PLAIN = /^\d{1,9}([.,]\d{1,2})?$/;

/** Prices without cents, so "25.00" is a slip and not 25 rupiah. */
const WHOLE = new Set(["IDR"]);

/** Reads "25.000", "25,000" and "25000" as the same price. People write thousands in both ways, and no price has three decimals. */
export function localAmount(text: string, code: string): number | null {
  const typed = text.trim();
  const plain = ENGLISH.test(typed) ? typed.replaceAll(",", "") : EUROPEAN.test(typed) ? typed.replaceAll(".", "").replace(",", ".") : PLAIN.test(typed) ? typed.replace(",", ".") : "0";
  return WHOLE.has(code) && plain.includes(".") ? null : Number(plain) || null;
}

/** Rounds up to a whole cent, so a shop never gets less than its price. The tiny step back keeps an exact price exact. */
export function inDollars(amount: number, perDollar: number): bigint | null {
  const cents = Math.ceil((amount / perDollar) * 100 - 1e-6);
  return cents <= MOST_CENTS ? BigInt(cents) * CENT : null;
}

export const localText = (code: string, amount: number) => `${code} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** How many characters a note can have next to the local price. */
export const noteRoom = (local: string) => (local ? MAX_TEXT - local.length - 2 : MAX_TEXT);

/** The buyer reads the price on the menu, so the bill repeats it. */
export const noteWith = (note: string, local: string) => (local ? [note.slice(0, noteRoom(local)).trim(), local].filter(Boolean).join(", ") : note);

const NOTED = /(?:^|, )([A-Z]{3}) ([\d,]+(?:\.\d{1,2})?)$/;
/** Rates move between the bill and the payment, and a bill is rounded up to a cent. */
const TOLERANCE = 0.05;

/** What the dollars of a bill are in local money, when its note says something else. Anyone can write any note into a bill link. */
export function wrongNote(note: string, amount: bigint, fiat: Rates["fiat"]): { says: string; worth: string } | null {
  const [, code, written] = note.match(NOTED) ?? [];
  if (!code || !Object.hasOwn(fiat, code)) return null;
  const said = Number(written.replaceAll(",", ""));
  const worth = toNumber(amount) * fiat[code];
  if (Math.abs(worth - said) <= said * TOLERANCE + fiat[code] / 100) return null;
  return { says: localText(code, said), worth: localText(code, Math.round(worth)) };
}
