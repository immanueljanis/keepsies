import { StrKey, hash } from "@stellar/stellar-sdk";
import { CENT } from "./money.ts";

export interface Bill {
  payee: string;
  amount: bigint;
  order: string;
}
export interface NamedBill extends Bill {
  shop: string;
  note: string;
}

export const MAX_TEXT = 40;

const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

export const newOrder = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
export const orderOf = (id: string) => toHex(hash(Buffer.from(id)));

export function billLink(origin: string, bill: NamedBill): string {
  const query = new URLSearchParams({ to: bill.payee, amount: bill.amount.toString(), order: bill.order, shop: bill.shop, note: bill.note });
  return `${origin}/pay?${query}`;
}

export const isAddress = (text: string) => StrKey.isValidEd25519PublicKey(text);

export function readBill(params: Record<string, string | string[] | undefined>): NamedBill | null {
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const [payee, amount, order] = [text("to"), text("amount"), text("order")];
  if (!isAddress(payee) || !/^[1-9]\d{0,14}$/.test(amount) || BigInt(amount) % CENT !== 0n || !/^[0-9a-f]{64}$/.test(order)) return null;
  return { payee, amount: BigInt(amount), order, shop: text("shop").slice(0, MAX_TEXT), note: text("note").slice(0, MAX_TEXT) };
}

export const billFromLink = (link: string) => readBill(Object.fromEntries(new URLSearchParams(link.trim().split("?")[1] ?? "")));
