import { UNIT } from "./config.ts";

export const CENT = UNIT / 100n;

const format = (value: number, digits: number) =>
  value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const toNumber = (amount: bigint, decimals = 7) => Number(amount) / 10 ** decimals;
export const dollars = (amount: bigint) => `$${format(toNumber(amount), 2)}`;
export const units = (amount: bigint, decimals = 7) => format(toNumber(amount, decimals), toNumber(amount, decimals) >= 100 ? 0 : 2);
export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

export function parseAmount(text: string): bigint | null {
  const match = text.trim().match(/^(\d{1,8})(?:\.(\d{1,7})|,(\d{1,2}))?$/);
  if (!match) return null;
  const amount = BigInt(match[1]) * UNIT + BigInt((match[2] ?? match[3] ?? "").padEnd(7, "0"));
  return amount > 0n ? amount : null;
}

export function parseDollars(text: string): bigint | null {
  const amount = parseAmount(text);
  return amount !== null && amount % CENT === 0n ? amount : null;
}

export const toText = (amount: bigint) => `${amount / UNIT}.${(amount % UNIT).toString().padStart(7, "0")}`;
