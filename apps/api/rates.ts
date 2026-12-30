import { setTimeout as pause } from "node:timers/promises";
import { address, readOn } from "@keepsies/core/chain.ts";
import { borrowRate, type Reserve } from "@keepsies/core/position.ts";
import type { Rates } from "@keepsies/core/rates.ts";
import { MAINNET, offChain, type Price } from "./prices.ts";

/** Reflector's feed of currencies on mainnet. It has no rupiah. */
const CURRENCIES = "CBKGPWGKSKZF52CFHMTRR23TBWTPMRDIYZ4O2P5VS65BMHYH4DXMCJZC";
const LENDER = "CBAKAZUEJBAFA2DCGBRS2WKJT3FNIMJBHTFL76AY7XMAVEINQNNIQWAO";
const MAINNET_USDC = "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75";
/** Banks close for a long weekend, and the last rate then stays the right one. The day of a rate starts at midnight, but it comes out in the afternoon. */
const MAX_AGE_MS = 6 * 86_400_000;
const WAIT_MS = 5_000;
/** How long the last good number stands in for a source that fails. */
const KEEP_MS = 60 * 60_000;

async function getJson(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(WAIT_MS) });
  if (!response.ok) throw new Error(`answer ${response.status}`);
  return response.json();
}

export function mustBeFresh(at: number, now = Date.now()): void {
  if (!(at > now - MAX_AGE_MS)) throw new Error("the rate is too old");
}

async function reflector(code: string): Promise<number> {
  const found = await readOn<Price | null>(MAINNET, CURRENCIES, "lastprice", offChain(code));
  if (!found) throw new Error("there is no rate");
  mustBeFresh(Number(found.timestamp) * 1000);
  return 1e14 / Number(found.price);
}

/** The daily rate of the European Central Bank. */
async function centralBank(code: string): Promise<number> {
  const { date, rates } = await getJson(`https://api.frankfurter.dev/v1/latest?base=USD&symbols=${code}`);
  mustBeFresh(Date.parse(date));
  return rates[code];
}

/** What Etherfuse pays on a bond now. It wants the address of the bond on Solana, but the rate is the same on Stellar. */
const etherfuse = async (bond: string) => (await getJson(`https://api.etherfuse.com/lookup/bonds/cost/${bond}`)).current_basis_points / 10_000;

type Ask = () => Promise<number>;
export interface Sources {
  fiat: Record<string, Ask>;
  yields: Record<string, Ask>;
  loan: Ask;
}

const LIVE: Sources = {
  fiat: {
    IDR: () => centralBank("IDR"),
    MXN: () => reflector("MXN"),
    BRL: () => reflector("BRL"),
    EUR: () => reflector("EUR"),
    PHP: () => reflector("PHP"),
  },
  yields: {
    CETES: () => etherfuse("CETES7CKqqKQizuSN6iWQwmTeFRjbJR6Vw2XRKfEDR8f"),
    TESOURO: () => etherfuse("BRNTNaZeTJANz9PeuD8drNbBHwGgg7ZTjiQYrFgWQ48p"),
    USTRY: () => etherfuse("USTRYnGgcHAhdWsanv8BG6vHGd4p7UGgoB9NRd8ei7j"),
  },
  loan: async () => borrowRate(await readOn<Reserve>(MAINNET, LENDER, "get_reserve", address(MAINNET_USDC))),
};

const tooSlow = (ms: number) => pause(ms, undefined, { ref: false }).then(() => Promise.reject(new Error("no answer in time")));

/** One source that fails, or takes too long, falls back to its last good number for an hour. Without one, only that number is missing. */
export function createRates({ fiat, yields, loan }: Sources = LIVE, wait = WAIT_MS, now: () => number = Date.now): () => Promise<Rates> {
  const good = new Map<string, { value: number; at: number }>();

  async function usable(name: string, ask: Ask, most: number): Promise<number | null> {
    try {
      const value = await Promise.race([ask(), tooSlow(wait)]);
      if (!Number.isFinite(value) || value <= 0 || value >= most) throw new Error(`the answer makes no sense: ${value}`);
      good.set(name, { value, at: now() });
      return value;
    } catch (error) {
      console.error(`rates: no ${name}`, error instanceof Error ? error.message : "");
      const last = good.get(name);
      return last && now() - last.at < KEEP_MS ? last.value : null;
    }
  }

  async function each(asks: Record<string, Ask>, most: number): Promise<Record<string, number>> {
    const found = await Promise.all(Object.entries(asks).map(async ([name, ask]) => [name, await usable(name, ask, most)] as const));
    return Object.fromEntries(found.filter((pair): pair is [string, number] => pair[1] !== null));
  }

  return async () => {
    const [money, bonds, interest] = await Promise.all([each(fiat, 1e6), each(yields, 0.5), usable("loan", loan, 1)]);
    return { fiat: money, yields: bonds, loan: interest };
  };
}
