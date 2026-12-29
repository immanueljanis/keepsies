import { getMarket } from "@keepsies/core/chain.ts";
import { toNumber } from "@keepsies/core/money.ts";
import { RISK_FALL, keepOptions, spendShare } from "@keepsies/core/position.ts";
import { UNIT } from "@keepsies/core/config.ts";
import { SAMPLE, type AssetCode, type Market } from "./sample";

/** Testnet on 29 Dec 2026. Only for a build that cannot reach the network. */
const LAST_KNOWN: Market = {
  price: { XLM: 0.1119, CETES: 0.0581 },
  lock: { XLM: 153.4, CETES: 295.3 },
  spendShare: 0.291,
  rate: 0.00088,
  fall: 0.697,
  warnAt: 0.624,
};

async function read(): Promise<Market> {
  const market = await getMarket();
  const options = keepOptions(market, BigInt(SAMPLE.usd) * UNIT);
  const of = (code: AssetCode) => {
    const option = options.find(({ asset }) => asset.code === code);
    if (!option) throw new Error(`${code} has no fresh price or cannot be locked.`);
    return option;
  };
  const xlm = of("XLM");
  const cetes = of("CETES");
  return {
    price: { XLM: toNumber(xlm.asset.price), CETES: toNumber(cetes.asset.price) },
    lock: { XLM: toNumber(xlm.lock, xlm.asset.decimals), CETES: toNumber(cetes.lock, cetes.asset.decimals) },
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
