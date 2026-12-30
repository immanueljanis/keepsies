import { balanceOf, getWallet } from "@keepsies/core/chain.ts";
import { MOST_PER_SALE, TOKENS } from "@keepsies/core/config.ts";
import { REPAY_MARGIN, saleFor, type Sale, type Wallet } from "@keepsies/core/position.ts";
import { offerSale, type SaleOffer } from "@keepsies/core/sale.ts";
import { Refusal } from "./errors.ts";
import { within, type Reserve } from "./limits.ts";
import { treasury } from "./treasury.ts";

export function salesOf(wallet: Wallet, stock: bigint): Sale[] {
  if (wallet.debt === 0n) throw new Refusal("INVALID_INPUT", "You owe nothing.");
  if (wallet.debt > MOST_PER_SALE) throw new Refusal("INVALID_INPUT", "Our test wallet repays debts of at most $100.");
  const sales = saleFor(wallet);
  if (!sales) throw new Refusal("INVALID_INPUT", "What you locked is worth less than you owe. Repay with dollars instead.");
  if (stock < wallet.debt + REPAY_MARGIN) throw new Refusal("UPSTREAM_ERROR", "Our test wallet is out of dollars. Try again later.");
  return sales;
}

/** An offer of our test wallet to repay a debt and take a part of the locked assets for it, at the price of the pool. */
export async function buyFrom(owner: string, reserve: Reserve): Promise<SaleOffer> {
  const buyer = treasury();
  if (!buyer) throw new Refusal("CONFIG_MISSING", "Nobody buys test assets right now. Get free test dollars instead.");
  const [wallet, stock] = await Promise.all([getWallet(owner), balanceOf(TOKENS.USDC.contract, buyer.address)]);
  const sales = salesOf(wallet, stock ?? 0n);
  return within(reserve, () => offerSale(buyer, owner, wallet.debt, sales));
}
