import { setTimeout as pause } from "node:timers/promises";
import { Networks, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import { address, invoke, readOn, read, type Signer } from "@keepsies/core/chain.ts";
import { BLEND_POOL, TOKENS, type TokenCode } from "@keepsies/core/config.ts";
import { inTurn } from "./treasury.ts";

export const MAINNET = { server: new rpc.Server("https://mainnet.sorobanrpc.com", { timeout: 10_000 }), passphrase: Networks.PUBLIC };
const EVERY_MS = 10 * 60_000;
const RETRY_MS = 60_000;
const MAX_AGE_SECONDS = 12n * 3_600n;
/** Reflector counts prices in 14 decimals, Keepsies in 7. */
const TO_KEEPSIES = 10n ** 7n;

const symbol = (text: string) => xdr.ScVal.scvSymbol(text);
/** The name of something that is not a Stellar token, as Reflector writes it. */
export const offChain = (code: string) => xdr.ScVal.scvVec([symbol("Other"), symbol(code)]);
const exchanges = (code: string) => ({ feed: "CAFJZQWSED6YAWZU3GWRTOCNPPCGBN32L7QV43XX5LZLFTK6JLN34DLN", asset: offChain(code) });
const stellarDex = (contract: string) => ({ feed: "CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M", asset: xdr.ScVal.scvVec([symbol("Stellar"), address(contract)]) });

/** Where the mainnet price of each test token comes from: a Reflector feed and the name of the asset in it. */
const SOURCES: Record<TokenCode, { feed: string; asset: xdr.ScVal }> = {
  USDC: exchanges("USDC"),
  XLM: exchanges("XLM"),
  EURC: exchanges("EURC"),
  BTC: exchanges("BTC"),
  ETH: exchanges("ETH"),
  CETES: stellarDex("CAL6ER2TI6CTRAY6BFXWNWA7WTYXUXTQCHUBCIBU5O6KM3HJFG6Z6VXV"),
  TESOURO: stellarDex("CD6M4R2322BYCY2LNWM74PEBQAQ63SA3DUJLI3L4225U4ZVCLMSCBCIS"),
  USTRY: stellarDex("CBLV4ATSIWU67CFSQU2NVRKINQIKUZ2ODSZBUJTJ43VJVRSBTZYOPNUR"),
  PYUSD: stellarDex("CCCRWH6Q3FNP3I2I57BDLM5AFAT7O6OF6GKQOC6SSJNDAVRZ57SPHGU2"),
};

export interface Price {
  price: bigint;
  timestamp: bigint;
}
export type Quote = (code: TokenCode) => Promise<Price | null>;

const mainnet: Quote = (code) => readOn<Price | null>(MAINNET, SOURCES[code].feed, "lastprice", SOURCES[code].asset);

/**
 * The mainnet prices of these tokens and the time of the oldest one. The test oracle keeps one time for all prices, so an
 * old price must never look new. One token without a price from the last twelve hours refuses all of them.
 */
export async function mainnetPrices(codes: TokenCode[], quote: Quote = mainnet, now = Date.now()): Promise<{ prices: bigint[]; timestamp: bigint }> {
  const oldestAllowed = BigInt(Math.floor(now / 1000)) - MAX_AGE_SECONDS;
  const quotes = await Promise.all(
    codes.map(async (code) => {
      const found = await quote(code);
      const price = found ? found.price / TO_KEEPSIES : 0n;
      if (!found || price <= 0n || found.timestamp < oldestAllowed) throw new Error(`no fresh mainnet price for ${code}`);
      return { price, timestamp: found.timestamp };
    }),
  );
  return { prices: quotes.map(({ price }) => price), timestamp: quotes.map(({ timestamp }) => timestamp).reduce((a, b) => (a < b ? a : b)) };
}

const CODES = new Map(Object.entries(TOKENS).map(([code, { contract }]) => [contract, code as TokenCode]));

/** Copies the mainnet price of every token that the test oracle knows into it, in one transaction. */
export async function copyPrices(signer: Signer, oracle: string): Promise<string> {
  const assets = await read<[kind: string, contract: string][]>(oracle, "assets");
  const codes = assets.map(([, contract]) => {
    const code = CODES.get(contract);
    if (!code) throw new Error(`the oracle has an unknown token ${contract}`);
    return code;
  });
  const { prices, timestamp } = await mainnetPrices(codes);
  const list = xdr.ScVal.scvVec(prices.map((price) => nativeToScVal(price, { type: "i128" })));
  return inTurn(() => invoke(signer, oracle, "set_price", list, nativeToScVal(timestamp, { type: "u64" })));
}

/** Copies the prices every ten minutes until `signal` stops it, and tells `onNew` each time. Keepsies refuses a price older than a day, so a short failure changes nothing for a user. */
export async function keepPricesFresh(signer: Signer, signal: AbortSignal, onNew: () => void): Promise<void> {
  while (!signal.aborted) {
    const pool = read<{ oracle: string }>(BLEND_POOL, "get_config");
    const wait = await pool.then(({ oracle }) => copyPrices(signer, oracle)).then(
      () => {
        onNew();
        return EVERY_MS;
      },
      (error) => {
        console.error("prices: copying from mainnet failed, trying again", error instanceof Error ? error.message : "");
        return RETRY_MS;
      },
    );
    await pause(wait, undefined, { signal }).catch(() => null);
  }
}
