/** The story the landing page tells. Prices and interest are read from the chain, in market.ts. */
export type AssetCode = "XLM" | "CETES" | "TESOURO" | "USTRY" | "EURC" | "PYUSD" | "BTC" | "ETH";

export const SAMPLE = { shop: "Kopi Senja", title: "Two coffees", usd: 5 };

/** What SAMPLE.usd costs in this market, in plain numbers so it can reach the browser. */
export interface Market {
  price: Record<AssetCode, number>;
  /** How much of each asset SAMPLE.usd locks. */
  lock: Record<AssetCode, number>;
  /** Share of what you hold that you can spend. */
  spendShare: number;
  /** Yearly interest, as a share. */
  rate: number;
  /** How far XLM can fall before the pool can sell, as a share. */
  fall: number;
  /** Share of the locked XLM you owe when the app starts to say "at risk". */
  warnAt: number;
}

/** What you gain, or lose, in three months against having sold today. */
export function keepOrSell(usd: number, { price, rate }: Market, futurePrice: number) {
  const interest = usd * rate * 0.25;
  const result = usd * (futurePrice / price.XLM - 1) - interest;
  return { interest, keep: result >= 0, by: Math.abs(result) };
}
