import { Account, Address, Keypair, Memo, Operation, WebAuth, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import { orderOf } from "./bill.ts";
import { KeepsiesError, balanceOf, getReceipt, getWallet, pay, send, server, type Signer } from "./chain.ts";
import { PASSPHRASE, TOKENS, UNIT } from "./config.ts";
import { dollars, parseAmount, toText } from "./money.ts";
import { available, lockFor } from "./position.ts";

const HOST = "testanchor.stellar.org";
const SIGNING_KEY = "GCHLHDBOKG2JWMJQBTLSL5XG6NO7ESXI2TAQKZXCXWXB5WI2X6W233PR";
const READY = "pending_user_transfer_start";
const ENDED = ["completed", "refunded", "expired", "error", "no_market", "too_small", "too_large"];
export const CASH_LIMIT = { min: UNIT, max: 10n * UNIT };
const SYNC_TRIES = 6;
const RECENT_LEDGERS = 9_000;
const RESUME_SECONDS = 8 * 3_600;

export interface CashOut {
  id: string;
  token: string;
  url: string;
  amount: string;
}
interface AnchorTransaction {
  status: string;
  amount_in?: string;
  withdraw_anchor_account?: string;
  withdraw_memo?: string;
  withdraw_memo_type?: string;
}
export type CashOutStep = "form" | "send" | "waiting" | "done" | "stopped";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://${HOST}${path}`, { signal: AbortSignal.timeout(15_000), ...init });
  if (response.status === 401 || response.status === 403) throw new KeepsiesError("Your cash-out session ended. Start a new cash-out.", null);
  if (!response.ok) throw new KeepsiesError("The cash-out service did not answer. Try again.", null);
  return response.json();
}

export async function openCashOut(signer: Signer, amount: bigint): Promise<CashOut> {
  const { min, max } = CASH_LIMIT;
  if (amount < min || amount > max) throw new KeepsiesError(`Choose ${dollars(min)} to ${dollars(max)}.`, null);
  const query = new URLSearchParams({ account: signer.address, home_domain: HOST });
  const { transaction } = await call<{ transaction: string }>(`/auth?${query}`);
  const { tx, clientAccountID } = WebAuth.readChallengeTx(transaction, SIGNING_KEY, PASSPHRASE, HOST, HOST);
  if (clientAccountID !== signer.address) throw new KeepsiesError("The cash-out service sent a wrong sign-in request. Try again.", null);
  tx.addSignature(signer.address, Buffer.from(await signer.signHash(tx.hash())).toString("base64"));
  const headers = { "Content-Type": "application/json" };
  const { token } = await call<{ token: string }>("/auth", { method: "POST", headers, body: JSON.stringify({ transaction: tx.toXDR() }) });
  const usdc = TOKENS.USDC.asset;
  const { id, url } = await call<{ id: string; url: string }>("/sep24/transactions/withdraw/interactive", {
    method: "POST",
    headers: { ...headers, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ asset_code: usdc.getCode(), asset_issuer: usdc.getIssuer(), account: signer.address, amount: toText(amount) }),
  });
  return { id, token, url, amount: amount.toString() };
}

async function read({ id, token }: CashOut): Promise<AnchorTransaction> {
  const headers = { Authorization: `Bearer ${token}` };
  return (await call<{ transaction: AnchorTransaction }>(`/sep24/transaction?id=${encodeURIComponent(id)}`, { headers })).transaction;
}

export function stepOf(status: string): CashOutStep {
  if (status === "incomplete") return "form";
  if (status === READY) return "send";
  if (status === "completed") return "done";
  return ENDED.includes(status) ? "stopped" : "waiting";
}

export const cashOutStep = async (cashOut: CashOut) => stepOf((await read(cashOut)).status);

const memoOf = (type: string | undefined, value: string) =>
  type === "id" ? Memo.id(value) : type === "hash" ? Memo.hash(Buffer.from(value, "base64")) : Memo.text(value);

async function accountAt(owner: string): Promise<{ account: Account; ledger: number }> {
  const key = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(owner).xdrPublicKey() }));
  const { entries, latestLedger } = await server.getLedgerEntries(key);
  const entry = entries[0]?.val;
  if (entry?.type !== "account") throw new KeepsiesError("This wallet is not ready. Set it up first.", null);
  return { account: new Account(owner, entry.value.seqNum.toString()), ledger: latestLedger };
}

async function sentBefore(from: string, to: string, memo: string, ledger: number): Promise<string | null> {
  const topics = [[nativeToScVal("transfer", { type: "symbol" }), new Address(from).toScVal(), new Address(to).toScVal()].map((topic) => topic.toXDR("base64")).concat("*")];
  for (let tries = 0; tries < SYNC_TRIES; tries++) {
    const found = await server.getEvents({ startLedger: ledger - RECENT_LEDGERS, filters: [{ type: "contract", contractIds: [TOKENS.USDC.contract], topics }], limit: 100 }).catch(() => null);
    const match = found?.events.find((event) => memoIn(scValToNative(event.value)) === memo);
    if (match) return match.txHash;
    if (found && found.latestLedger >= ledger) return null;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new KeepsiesError("Stellar is still catching up. Try again in a moment.", null);
}

export function memoIn(value: bigint | { to_muxed_id?: bigint | string | Uint8Array }): string | null {
  const memo = typeof value === "bigint" ? undefined : value.to_muxed_id;
  if (memo === undefined) return null;
  return memo instanceof Uint8Array ? Buffer.from(memo).toString("base64") : memo.toString();
}

export async function finishCashOut(signer: Signer, cashOut: CashOut, contract: string): Promise<string | null> {
  const { status, amount_in, withdraw_anchor_account, withdraw_memo, withdraw_memo_type } = await read(cashOut);
  const step = stepOf(status);
  if (step === "waiting" || step === "done") return null;
  if (step === "stopped") throw new KeepsiesError("This cash-out has ended. Start a new one.", null);
  if (step === "form" || !withdraw_anchor_account || !withdraw_memo) throw new KeepsiesError("The form is not complete yet. Finish it first.", null);
  const amount = BigInt(cashOut.amount);
  if (parseAmount(amount_in ?? "") !== amount) throw new KeepsiesError("The cash-out service changed the amount. Start a new cash-out.", null);
  const bill = { payee: signer.address, amount, order: orderOf(cashOut.id) };
  const borrowed = await getReceipt(bill);
  if (borrowed && Date.now() / 1000 - Number(borrowed.paid_at) > RESUME_SECONDS) throw new KeepsiesError("This cash-out is too old to finish. The dollars you borrowed are in your wallet. Start a new cash-out.", null);
  if (!borrowed) {
    const wallet = await getWallet(signer.address);
    const asset = wallet.kept.find((kept) => kept.contract === contract && kept.canLock);
    if (!asset) throw new KeepsiesError("This cannot be locked right now. Choose another asset.", null);
    const lock = lockFor(wallet, asset, amount);
    if (lock > available(asset)) throw new KeepsiesError("Your balance is too low. Try a smaller amount.", null);
    await pay(signer, bill, contract, lock);
  }
  const { account, ledger } = await accountAt(signer.address);
  const earlier = await sentBefore(signer.address, withdraw_anchor_account, withdraw_memo, ledger);
  if (earlier) return earlier;
  if (borrowed && ((await balanceOf(TOKENS.USDC.contract, signer.address)) ?? 0n) < amount) throw new KeepsiesError("These dollars were already used. Start a new cash-out.", null);
  const payment = Operation.payment({ destination: withdraw_anchor_account, asset: TOKENS.USDC.asset, amount: toText(amount) });
  return send(signer, [payment], { account, memo: memoOf(withdraw_memo_type, withdraw_memo) });
}
