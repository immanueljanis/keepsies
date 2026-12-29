import { getMarket } from "@keepsies/core/chain.ts";
import { toNumber } from "@keepsies/core/money.ts";
import { RISK_FALL, keepOptions, spendShare } from "@keepsies/core/position.ts";
import { UNIT } from "@keepsies/core/config.ts";
import { SAMPLE, type AssetCode, type Market } from "./sample";

/** Testnet on 29 Dec 2026. Only for a build that cannot reach the network. */
const LAST_KNOWN: Market = {
  price: { XLM: 0.1094, CETES: 0.0604, TESOURO: 0.229, USTRY: 1.0835, EURC: 1.0685, PYUSD: 1, BTC: 48300, ETH: 1549 },
  lock: { XLM: 157, CETES: 284.2, TESOURO: 74.98, USTRY: 15.85, EURC: 16.07, PYUSD: 17.17, BTC: 0.000355, ETH: 0.01108 },
  spendShare: 0.291,
  rate: 0.00088,
  fall: 0.697,
  warnAt: 0.624,
};

const CODES = Object.keys(LAST_KNOWN.price) as AssetCode[];

async function read(): Promise<Market> {
  const market = await getMarket();
  const options = keepOptions(market, BigInt(SAMPLE.usd) * UNIT);
  const found = CODES.map((code) => {
    const option = options.find(({ asset }) => asset.code === code);
    if (!option) throw new Error(`${code} has no fresh price or cannot be locked.`);
    return { code, option };
  });
  const each = (value: (option: (typeof options)[number]) => number) =>
    Object.fromEntries(found.map(({ code, option }) => [code, value(option)])) as Record<AssetCode, number>;
  const xlm = found[CODES.indexOf("XLM")].option;
  return {
    price: each(({ asset }) => toNumber(asset.price)),
    lock: each(({ asset, lock }) => toNumber(lock, asset.decimals)),
    spendShare: spendShare(market),
    rate: market.interest,
    fall: xlm.fall,
    warnAt: (1 - RISK_FALL) * xlm.asset.weight,
  };
}

/** On a live site a failed read throws, so Next keeps serving the last page that worked. */
export async function readMarket(): Promise<Market> {
  try {
    return await read();
  } catch (error) {
    const live = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
    if (live) throw error;
    console.warn("Landing page uses the last known prices.", error);
    return LAST_KNOWN;
  }
}
