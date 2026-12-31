import {
  Account,
  Address,
  Asset,
  BASE_FEE,
  Contract,
  Keypair,
  Memo,
  Operation,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { BLEND_POOL, KEEPSIES, PASSPHRASE, RPC_URL, TOKENS } from "./config.ts";
import { isAddress, type Bill } from "./bill.ts";
import { toText } from "./money.ts";
import { REPAY_MARGIN, borrowRate, canLock, ceilDiv, missingToRepay, weightOf, type Kept, type Reserve, type Wallet } from "./position.ts";
import { shared } from "./shared.ts";

const RATE_SCALE = 1_000_000_000_000n;
export const BLEND = { withdrawCollateral: 3, repay: 5 };
const NO_ACCOUNT = 6;
const NO_TRUSTLINE = 13;
const VALID_SECONDS = 60;
const FUNDING_TRIES = 10;
const QUEUE_FULL = -32004;
const BUSY_WAITS = [500, 1_000, 2_000, 4_000];
const MAX_PRICE_AGE = 86_400;
/** More than anybody can lock. The pool then gives back all that is left. */
export const EVERYTHING = 2n ** 86n;
const NEEDS_MEMO = "This address needs a memo, which Keepsies cannot send. It may belong to an exchange. Ask for another address.";
const USDC_ISSUER = TOKENS.USDC.asset.getIssuer()!;

export const server = new rpc.Server(RPC_URL, { timeout: 10_000 });

export interface Signer {
  address: string;
  signHash(hash: Uint8Array): Promise<Uint8Array>;
}

export class KeepsiesError extends Error {
  code: number | null;
  constructor(message: string, code: number | null) {
    super(message);
    this.code = code;
  }
}

export const messageOf = (error: unknown) => (error instanceof KeepsiesError ? error.message : "Could not reach the network. Try again.");

const REASONS: Record<number, string> = {
  2002: "This bill is already paid. Ask the shop for a new one.",
  2003: "This is more than your 30% limit. Try a smaller amount.",
  2004: "There is no fresh price right now. Try again later.",
  2006: "You have none of this saved. Choose another asset.",
  2007: "This address cannot receive money. Ask the shop for another one.",
  1205: "This would put what you keep at risk. Try a smaller amount.",
  1206: "The lending pool is paused. Try again later.",
  1207: "The lending pool is low on dollars. Try a smaller amount.",
  1210: "There is no fresh price right now. Try again later.",
  1217: "What you locked just changed. Check the new amount and try again.",
  1219: "This debt is already repaid.",
  3001: "Prices did not fall far enough for Auto-protect.",
  3002: "This Auto-protect is no longer on. Turn it on again.",
  3003: "There is no fresh price right now. Try again later.",
  3004: "What you locked is worth less than you owe. Repay with dollars instead.",
  3006: "You owe more than Auto-protect can repay at once. Repay with dollars instead.",
  10: "Your balance is too low. Try a smaller amount.",
  13: "The shop cannot receive USDC yet. Ask them to turn it on.",
};

function toError(detail: string): KeepsiesError {
  const code = Number(detail.match(/Error\(Contract, #(\d+)\)/)?.[1] ?? NaN);
  if (Number.isNaN(code)) return new KeepsiesError(`Stellar rejected this: ${detail.slice(0, 160)}. Try again.`, null);
  return new KeepsiesError(REASONS[code] ?? `Stellar rejected this (code ${code}). Try again.`, code);
}

export const address = (value: string) => new Address(value).toScVal();
export const i128 = (value: bigint) => nativeToScVal(value, { type: "i128" });
const order = (hex: string) => xdr.ScVal.scvBytes(Buffer.from(hex, "hex"));

interface Network {
  server: rpc.Server;
  passphrase: string;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks again when the public server is too busy. A simulation changes nothing on the chain, so asking twice is safe. */
export async function whenFree<T>(ask: () => Promise<T>, waits = BUSY_WAITS): Promise<T> {
  for (const wait of waits) {
    try {
      return await ask();
    } catch (error) {
      if ((error as { code?: unknown } | null)?.code !== QUEUE_FULL) throw error;
      await pause(wait);
    }
  }
  return ask();
}

/** Calls a contract without a transaction, on the given network. */
export async function readOn<T>(network: Network, contract: string, method: string, ...args: xdr.ScVal[]): Promise<T> {
  const source = new Account(USDC_ISSUER, "0");
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: network.passphrase })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(VALID_SECONDS)
    .build();
  const result = await whenFree(() => network.server.simulateTransaction(tx));
  if (rpc.Api.isSimulationError(result)) throw toError(result.error);
  return scValToNative(result.result!.retval) as T;
}

export const read = <T>(contract: string, method: string, ...args: xdr.ScVal[]) => readOn<T>({ server, passphrase: PASSPHRASE }, contract, method, ...args);

export const invoke = (signer: Signer, contract: string, method: string, ...args: xdr.ScVal[]) =>
  submit(signer, [new Contract(contract).call(method, ...args)], { simulate: true });

export const send = (signer: Signer, operations: xdr.Operation[], options: { memo?: Memo; account?: Account } = {}) =>
  submit(signer, operations, { simulate: false, ...options });

async function outcome(hash: string): Promise<"SUCCESS" | "FAILED" | "NOT_FOUND" | null> {
  let last = null;
  for (let left = VALID_SECONDS + 15; left > 0; left--) {
    last = await server.getTransaction(hash).then(({ status }) => status, () => null);
    if (last === "SUCCESS" || last === "FAILED") return last;
    await pause(1000);
  }
  return last;
}

async function build(signer: Signer, operations: xdr.Operation[], options: { memo?: Memo; account?: Account }) {
  const builder = new TransactionBuilder(options.account ?? (await server.getAccount(signer.address)), {
    fee: (Number(BASE_FEE) * 10).toString(),
    networkPassphrase: PASSPHRASE,
  }).setTimeout(VALID_SECONDS);
  operations.forEach((operation) => builder.addOperation(operation));
  if (options.memo) builder.addMemo(options.memo);
  return builder.build();
}

async function simulate(tx: ReturnType<TransactionBuilder["build"]>) {
  const simulation = await whenFree(() => server.simulateTransaction(tx));
  if (rpc.Api.isSimulationError(simulation)) throw toError(simulation.error);
  return simulation;
}

/** Fails for the same reasons as `submit`, and sends nothing. */
export async function rehearse(signer: Signer, operations: xdr.Operation[]): Promise<void> {
  await simulate(await build(signer, operations, {}));
}

export async function submit(signer: Signer, operations: xdr.Operation[], options: { simulate: boolean; memo?: Memo; account?: Account }) {
  let tx = await build(signer, operations, options);
  if (options.simulate) tx = rpc.assembleTransaction(tx, await simulate(tx)).build();
  tx.addSignature(signer.address, Buffer.from(await signer.signHash(tx.hash())).toString("base64"));
  const sent = await server.sendTransaction(tx).catch(() => null);
  if (sent?.status === "ERROR" || sent?.status === "TRY_AGAIN_LATER") throw new KeepsiesError("Stellar did not accept the transaction. Nothing changed. Try again.", null);
  const hash = sent?.hash ?? Buffer.from(tx.hash()).toString("hex");
  const result = await outcome(hash);
  if (result === "SUCCESS") return hash;
  if (result === "FAILED" && options.simulate) await simulate(tx);
  if (result === null) throw new KeepsiesError("Could not confirm the transaction. Check your connection, then try again.", null);
  throw new KeepsiesError("The transaction did not go through. Nothing changed. Try again.", null);
}

interface Positions {
  collateral: Record<string, bigint>;
  liabilities: Record<string, bigint>;
}

export async function balanceOf(contract: string, owner: string): Promise<bigint | null> {
  try {
    return await read<bigint>(contract, "balance", address(owner));
  } catch (error) {
    if (error instanceof KeepsiesError && (error.code === NO_ACCOUNT || error.code === NO_TRUSTLINE)) return null;
    throw error;
  }
}

export const canReceiveDollars = async (owner: string) => (await balanceOf(TOKENS.USDC.contract, owner)) !== null;

async function needsMemo(owner: string): Promise<boolean> {
  const accountId = Keypair.fromPublicKey(owner).xdrAccountId();
  const { entries } = await server.getLedgerEntries(xdr.LedgerKey.data(new xdr.LedgerKeyData({ accountId, dataName: "config.memo_required" })));
  const entry = entries[0]?.val;
  return entry?.type === "data" && Buffer.from(entry.data.dataValue.value).toString() === "1";
}

async function refuseLostDollars(payee: string): Promise<void> {
  if (payee === USDC_ISSUER) throw new KeepsiesError("This is the address of USDC itself. Dollars sent to it are lost. Use the address of a wallet.", null);
  if (await needsMemo(payee)) throw new KeepsiesError(NEEDS_MEMO, null);
}

export async function checkPayee(payee: string): Promise<void> {
  if (!isAddress(payee)) throw new KeepsiesError("This is not a Stellar address. Check that it starts with G and has 56 characters.", null);
  const [ready] = await Promise.all([canReceiveDollars(payee), refuseLostDollars(payee)]);
  if (!ready) throw new KeepsiesError("This address cannot receive USDC yet. Turn on USDC in that wallet first.", null);
}

export async function withdrawAll(signer: Signer, to: string): Promise<{ hash: string; amount: bigint }> {
  if (to === signer.address) throw new KeepsiesError("This is the address of this wallet. Type another one.", null);
  await checkPayee(to);
  const amount = await balanceOf(TOKENS.USDC.contract, signer.address);
  if (!amount) throw new KeepsiesError("There is nothing to withdraw yet. Make a sale first.", null);
  const hash = await send(signer, [Operation.payment({ destination: to, asset: TOKENS.USDC.asset, amount: toText(amount) })]);
  return { hash, amount };
}

interface Token {
  code: string;
  decimals: number;
  classic: Asset | null;
}

/** The tokens that Keepsies knows need no question to the network. A new asset of the pool is read from the chain. */
const tokens = new Map<string, Promise<Token>>(
  Object.entries(TOKENS).map(([code, { asset, contract }]) => [contract, Promise.resolve({ code, decimals: 7, classic: asset.isNative() ? null : asset })]),
);

async function readToken(contract: string): Promise<Token> {
  const [name, symbol, decimals] = await Promise.all([read<string>(contract, "name"), read<string>(contract, "symbol"), read<number>(contract, "decimals")]);
  const [code, issuer] = name.split(":");
  const classic = /^[A-Za-z0-9]{1,12}$/.test(code) && StrKey.isValidEd25519PublicKey(issuer ?? "") ? new Asset(code, issuer) : null;
  return classic?.contractId(PASSPHRASE) === contract ? { code, decimals, classic } : { code: symbol, decimals, classic: null };
}

export function tokenOf(contract: string): Promise<Token> {
  const token = tokens.get(contract) ?? readToken(contract);
  tokens.set(contract, token);
  token.catch(() => tokens.delete(contract));
  return token;
}

async function freshPrice(oracle: string, contract: string): Promise<bigint | null> {
  const asset = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Stellar"), address(contract)]);
  const data = await read<{ price: bigint; timestamp: bigint } | null>(oracle, "lastprice", asset).catch((error) => {
    if (error instanceof KeepsiesError) return null;
    throw error;
  });
  return data && data.price > 0n && Number(data.timestamp) + MAX_PRICE_AGE > Date.now() / 1000 ? data.price : null;
}

const poolAssets = () => shared("assets", () => read<string[]>(BLEND_POOL, "get_reserve_list"));
const reserve = (contract: string) => read<Reserve>(BLEND_POOL, "get_reserve", address(contract));

/** The limit of the contract, the oracle of the pool, and the rules and the price of one asset. */
const getLimit = () => shared("limit", () => read<{ limit_bps: number }>(KEEPSIES, "config"));
const getPool = () => shared("pool", () => read<{ oracle: string }>(BLEND_POOL, "get_config"));
const rulesOf = (contract: string) => shared(`rules ${contract}`, () => reserve(contract));
const priceOf = (oracle: string, contract: string) => shared(`price ${contract}`, () => freshPrice(oracle, contract));

async function getPosition(owner: string) {
  const [positions, list, usdc, dollars] = await Promise.all([
    read<Positions>(BLEND_POOL, "get_positions", address(owner)),
    poolAssets(),
    reserve(TOKENS.USDC.contract),
    balanceOf(TOKENS.USDC.contract, owner),
  ]);
  const owed = positions.liabilities[list.indexOf(TOKENS.USDC.contract)] ?? 0n;
  return {
    list,
    usdc,
    dollars: dollars ?? 0n,
    debt: ceilDiv(owed * usdc.data.d_rate, RATE_SCALE),
    locked: new Map(Object.entries(positions.collateral).map(([index, shares]) => [list[Number(index)], shares])),
  };
}

export async function getWallet(owner: string): Promise<Wallet> {
  const [config, pool, standing, position] = await Promise.all([
    getLimit(),
    getPool(),
    read<{ collateral: bigint; debt: bigint }>(KEEPSIES, "standing", address(owner)),
    getPosition(owner),
  ]);
  const limitBps = BigInt(config.limit_bps);
  const kept = await Promise.all(
    position.list.filter((contract) => contract !== TOKENS.USDC.contract).map(async (contract): Promise<Kept | null> => {
      const [token, asset, price, free] = await Promise.all([tokenOf(contract), rulesOf(contract), priceOf(pool.oracle, contract), balanceOf(contract, owner)]);
      if (price === null) return null;
      const saved = ((position.locked.get(contract) ?? 0n) * asset.data.b_rate) / RATE_SCALE;
      const weight = weightOf(asset, position.usdc);
      return { contract, code: token.code, decimals: token.decimals, price, free: free ?? 0n, saved, weight, canLock: canLock(asset, weight, limitBps) };
    }),
  );
  return {
    kept: kept.filter((asset) => asset !== null).filter((asset) => asset.canLock || asset.saved > 0n),
    dollars: position.dollars,
    debt: position.debt,
    collateralValue: standing.collateral,
    debtValue: standing.debt,
    limitBps,
    interest: borrowRate(position.usdc),
  };
}

/** Prices, limit and interest as an empty wallet sees them, for pages without a wallet. */
export async function getMarket(): Promise<Wallet> {
  const [config, pool, list, usdc] = await Promise.all([
    getLimit(),
    getPool(),
    poolAssets(),
    reserve(TOKENS.USDC.contract),
  ]);
  const limitBps = BigInt(config.limit_bps);
  const kept = await Promise.all(
    list.filter((contract) => contract !== TOKENS.USDC.contract).map(async (contract): Promise<Kept | null> => {
      const [token, asset, price] = await Promise.all([tokenOf(contract), rulesOf(contract), priceOf(pool.oracle, contract)]);
      if (price === null) return null;
      const weight = weightOf(asset, usdc);
      return { contract, code: token.code, decimals: token.decimals, price, free: 0n, saved: 0n, weight, canLock: canLock(asset, weight, limitBps) };
    }),
  );
  return {
    kept: kept.filter((asset) => asset !== null),
    dollars: 0n,
    debt: 0n,
    collateralValue: 0n,
    debtValue: 0n,
    limitBps,
    interest: borrowRate(usdc),
  };
}

export async function pay(signer: Signer, bill: Bill, contract: string, lock: bigint): Promise<string> {
  if (bill.payee !== signer.address) await refuseLostDollars(bill.payee);
  const args = [address(signer.address), address(bill.payee), address(contract)];
  return invoke(signer, KEEPSIES, "pay", ...args, i128(lock), i128(bill.amount), order(bill.order));
}

export interface Receipt {
  buyer: string;
  kept: string;
  locked: bigint;
  amount: bigint;
  price: bigint;
  paid_at: bigint;
}

export function getReceipt(bill: Bill): Promise<Receipt | null> {
  return read<Receipt | null>(KEEPSIES, "receipt", address(bill.payee), order(bill.order), i128(bill.amount));
}

export type PoolRequest = [type: number, contract: string, amount: bigint];

/** The arguments of one call to the pool: `payer` pays what goes in and gets what comes out. */
export function submitArgs(owner: string, payer: string, requests: PoolRequest[]): xdr.ScVal[] {
  const request = ([type, contract, amount]: PoolRequest) =>
    xdr.ScVal.scvMap(
      Object.entries({ address: address(contract), amount: i128(amount), request_type: xdr.ScVal.scvU32(type) }).map(
        ([key, val]) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val }),
      ),
    );
  return [address(owner), address(payer), address(payer), xdr.ScVal.scvVec(requests.map(request))];
}

export async function repayAll(signer: Signer): Promise<string> {
  const position = await getPosition(signer.address);
  if (missingToRepay(position) > 0n) throw new KeepsiesError("You need more dollars to repay. Get free test dollars first.", null);
  const requests: PoolRequest[] = [...position.locked.keys()].map((contract) => [BLEND.withdrawCollateral, contract, EVERYTHING]);
  if (position.debt > 0n) requests.unshift([BLEND.repay, TOKENS.USDC.contract, position.debt + REPAY_MARGIN]);
  if (requests.length === 0) throw new KeepsiesError("You owe nothing. Scan a shop to spend.", null);
  return invoke(signer, BLEND_POOL, "submit", ...submitArgs(signer.address, signer.address, requests));
}

export async function prepareWallet(signer: Signer): Promise<void> {
  const held = (contract: string) => balanceOf(contract, signer.address);
  if ((await held(TOKENS.XLM.contract)) === null) {
    await server.fundAddress(signer.address).catch(() => null);
    for (let tries = 0; (await held(TOKENS.XLM.contract)) === null; tries++) {
      if (tries === FUNDING_TRIES) throw new KeepsiesError("Could not set up the wallet. Try again.", null);
      await pause(1000);
    }
  }
  const missing = await Promise.all(
    (await poolAssets()).map(async (contract) => {
      const [{ classic }, amount] = await Promise.all([tokenOf(contract), held(contract)]);
      return classic && amount === null ? [Operation.changeTrust({ asset: classic })] : [];
    }),
  );
  if (missing.flat().length > 0) await send(signer, missing.flat());
}
