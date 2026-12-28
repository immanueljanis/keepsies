import { Networks, StrKey, hash } from "@stellar/stellar-sdk";
import { PASSPHRASE, TOKENS } from "./config.ts";
import { CENT, parseDollars } from "./money.ts";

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

export interface PayRequest {
  payee: string;
  amount: bigint | null;
  note: string;
}
export type Code = { bill: NamedBill } | { request: PayRequest } | { problem: string };

const PAY_REQUEST = /^web\+stellar:pay\?/i;
const UNSUPPORTED = ["memo", "callback", "origin_domain", "signature"];

export function readCode(text: string): Code {
  const code = text.trim();
  if (isAddress(code)) return { request: { payee: code, amount: null, note: "" } };
  if (PAY_REQUEST.test(code)) return readPayRequest(new URLSearchParams(code.replace(PAY_REQUEST, "")));
  const bill = billFromLink(code);
  return bill ? { bill } : { problem: "This is not a Keepsies bill or a Stellar address." };
}

function readPayRequest(query: URLSearchParams): Code {
  const payee = query.get("destination") ?? "";
  if (!isAddress(payee)) return { problem: "This QR code has no Stellar address that Keepsies can pay." };
  if ((query.get("network_passphrase") ?? Networks.PUBLIC) !== PASSPHRASE) return { problem: "This QR code is for another Stellar network." };
  if (UNSUPPORTED.some((key) => query.has(key))) return { problem: "This QR code needs a memo or a check that Keepsies cannot do. Ask for a plain address." };
  const text = query.get("amount");
  const dollars = TOKENS.USDC.asset;
  const asksDollars = query.get("asset_code") === dollars.getCode() && query.get("asset_issuer") === dollars.getIssuer();
  const asksNothing = text === null && !query.has("asset_code") && !query.has("asset_issuer");
  if (!asksDollars && !asksNothing) return { problem: "This QR code asks for another asset. Keepsies pays in USDC." };
  const amount = text === null ? null : parseDollars(text);
  if (text !== null && amount === null) return { problem: "The amount in this QR code is not valid." };
  return { request: { payee, amount, note: (query.get("msg") ?? "").slice(0, MAX_TEXT) } };
}
