import { toNumber } from "@keepsies/core/money.ts";
import { valueOf, type KeepOption, type Wallet } from "@keepsies/core/position.ts";
import type { Rates } from "@keepsies/core/rates.ts";
import type { AssetRow } from "@/components/app/home-view";
import type { LoanTerms } from "@/components/app/loan-review";
import type { AssetChoice } from "@/components/ui/asset-picker";

/** Every asset that Keepsies takes, in the order that the pages show them. */
export const ASSET_NAMES: Record<string, string> = {
  XLM: "Stellar lumens",
  CETES: "Mexican bond",
  TESOURO: "Brazilian bond",
  USTRY: "US bond",
  EURC: "Digital euro",
  PYUSD: "PayPal dollar",
  BTC: "Bitcoin",
  ETH: "Ether",
};

export const assetRows = (wallet: Wallet): AssetRow[] =>
  wallet.kept.map((asset) => ({
    id: asset.contract,
    code: asset.code,
    name: ASSET_NAMES[asset.code] ?? "Asset",
    total: toNumber(asset.free + asset.saved, asset.decimals),
    locked: toNumber(asset.saved, asset.decimals),
    value: toNumber(valueOf(asset, asset.free + asset.saved)),
  }));

export const assetChoices = (options: KeepOption[], yields: Rates["yields"]): AssetChoice[] =>
  options.map(({ asset, lock, value, enough }) => ({
    id: asset.contract,
    code: asset.code,
    locks: toNumber(lock, asset.decimals),
    value: toNumber(value),
    enough,
    pays: yields[asset.code],
  }));

/** What a new loan costs, and what the locked bond pays meanwhile, for the review sheet. */
export const loanTerms = (wallet: Wallet, option: KeepOption, amount: bigint, { yields, loan }: Pick<Rates, "yields" | "loan">): LoanTerms => ({
  amount: toNumber(amount),
  code: option.asset.code,
  locks: toNumber(option.lock, option.asset.decimals),
  rate: wallet.interest,
  mainnetRate: loan,
  owedAfter: toNumber(wallet.debt + amount),
  fall: option.fall,
  pays: yields[option.asset.code],
  value: toNumber(option.value),
});

/** What the locked bonds of a wallet pay in a year, in dollars. */
export const bondIncome = (wallet: Wallet, yields: Rates["yields"]) =>
  wallet.kept.reduce((sum, asset) => sum + toNumber(valueOf(asset, asset.saved)) * (yields[asset.code] ?? 0), 0);
