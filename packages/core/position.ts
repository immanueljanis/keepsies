import { TOKENS, UNIT } from "./config.ts";
import { CENT } from "./money.ts";

export const REPAY_MARGIN = UNIT / 100n;
const LOCK_MARGIN_BPS = 10_300n;
/** XLM that a wallet never locks. Stellar holds back 0.5 XLM for each token a wallet can receive, 5 XLM with all of them, and the rest pays fees. */
const XLM_RESERVE = 7n * UNIT;
const RATE_UNIT = 10_000_000;
const HIGH_USE = 0.95;
const SAFE_FALL = 0.6;
export const RISK_FALL = 0.35;
const MIN_FALL = 0.5;

export interface Reserve {
  config: { enabled: boolean; c_factor: number; l_factor: number; r_base: number; r_one: number; r_two: number; r_three: number; util: number };
  data: { b_rate: bigint; b_supply: bigint; d_rate: bigint; d_supply: bigint; ir_mod: bigint };
}
export interface Kept {
  contract: string;
  code: string;
  decimals: number;
  price: bigint;
  free: bigint;
  saved: bigint;
  weight: number;
  canLock: boolean;
}
export interface Wallet {
  kept: Kept[];
  dollars: bigint;
  debt: bigint;
  collateralValue: bigint;
  debtValue: bigint;
  limitBps: bigint;
  interest: number;
}

export const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b;

export function borrowRate({ config, data }: Reserve): number {
  const [base, first, two, three, target] = [config.r_base, config.r_one, config.r_two, config.r_three, config.util].map((value) => value / RATE_UNIT);
  const supplied = Number(data.b_supply) * Number(data.b_rate);
  const used = supplied > 0 ? (Number(data.d_supply) * Number(data.d_rate)) / supplied : 0;
  const modifier = Number(data.ir_mod) / RATE_UNIT;
  if (used <= target) return modifier * (base + first * (used / target));
  if (used <= HIGH_USE) return modifier * (base + first + two * ((used - target) / (HIGH_USE - target)));
  return modifier * (base + first + two) + three * ((used - HIGH_USE) / (1 - HIGH_USE));
}

export const weightOf = (asset: Reserve, dollar: Reserve) => (asset.config.c_factor / RATE_UNIT) * (dollar.config.l_factor / RATE_UNIT);

export function canLock(asset: Reserve, weight: number, limitBps: bigint): boolean {
  return asset.config.enabled && weight > 0 && 1 - Number(limitBps) / 10_000 / weight >= MIN_FALL;
}

const one = (asset: Kept) => 10n ** BigInt(asset.decimals);
export const valueOf = (asset: Kept, amount: bigint) => (amount * asset.price) / one(asset);

export function available(asset: Kept): bigint {
  const free = asset.free - (asset.contract === TOKENS.XLM.contract ? XLM_RESERVE : 0n);
  return free > 0n ? free : 0n;
}

export function lockFor(wallet: Wallet, asset: Kept, amount: bigint): bigint {
  const needed = (debt: bigint) => ceilDiv(debt * LOCK_MARGIN_BPS, wallet.limitBps);
  const own = needed(amount);
  const whole = needed(wallet.debtValue + amount) - wallet.collateralValue;
  return ceilDiv((own > whole ? own : whole) * one(asset), asset.price);
}

const strength = (wallet: Wallet) => wallet.kept.reduce((sum, asset) => sum + Number(valueOf(asset, asset.saved)) * asset.weight, 0);
const fallLeft = (debt: bigint, held: number) => (debt === 0n ? 1 : held > 0 ? Math.max(0, 1 - Number(debt) / held) : 0);

export interface KeepOption {
  asset: Kept;
  lock: bigint;
  value: bigint;
  available: bigint;
  enough: boolean;
  fall: number;
}

export function keepOptions(wallet: Wallet, amount: bigint): KeepOption[] {
  return wallet.kept.filter((asset) => asset.canLock).map((asset) => {
    const lock = lockFor(wallet, asset, amount);
    const value = valueOf(asset, lock);
    const free = available(asset);
    const fall = fallLeft(wallet.debtValue + amount, strength(wallet) + Number(value) * asset.weight);
    return { asset, lock, value, available: free, enough: lock <= free, fall };
  });
}

/** Share of what you hold that you can spend, with the same margin as a payment. */
export const spendShare = (wallet: Pick<Wallet, "limitBps">) => Number(wallet.limitBps) / Number(LOCK_MARGIN_BPS);

export function spendable(wallet: Wallet): bigint {
  const room = (value: bigint) => (value * wallet.limitBps) / LOCK_MARGIN_BPS;
  const most = wallet.kept.filter((asset) => asset.canLock).reduce((most, asset) => {
    const free = valueOf(asset, available(asset));
    const [alone, whole] = [room(free), room(wallet.collateralValue + free) - wallet.debtValue];
    const amount = alone < whole ? alone : whole;
    return amount > most ? amount : most;
  }, 0n);
  return most - (most % CENT);
}

export function missingToRepay(wallet: Pick<Wallet, "debt" | "dollars">): bigint {
  const missing = wallet.debt === 0n ? 0n : wallet.debt + REPAY_MARGIN - wallet.dollars;
  return missing > 0n ? missing : 0n;
}

export interface Sale {
  asset: Kept;
  amount: bigint;
}

/** What to sell of the locked assets to repay the whole debt, from the largest one down. Null when they are worth less than the debt. */
export function saleFor(wallet: Wallet): Sale[] | null {
  const worth = (asset: Kept) => valueOf(asset, asset.saved);
  let left = wallet.debt;
  const sales: Sale[] = [];
  for (const asset of wallet.kept.filter(({ saved }) => saved > 0n).sort((a, b) => Number(worth(b) - worth(a)))) {
    if (left <= 0n) break;
    const needed = ceilDiv(left * one(asset), asset.price);
    const amount = needed < asset.saved ? needed : asset.saved;
    sales.push({ asset, amount });
    left -= valueOf(asset, amount);
  }
  return left > 0n ? null : sales;
}

export function safety(wallet: Wallet): { level: "safe" | "watch" | "risk"; percent: number; fall: number } {
  const percent = wallet.collateralValue > 0n ? Number((wallet.debtValue * 100n) / wallet.collateralValue) : 0;
  const fall = fallLeft(wallet.debtValue, strength(wallet));
  return { level: fall >= SAFE_FALL ? "safe" : fall >= RISK_FALL ? "watch" : "risk", percent, fall };
}

export const unsold = (amount: bigint, price: bigint, decimals = 7) => (amount * 10n ** BigInt(decimals)) / price;

export function keepingWinsBy(amount: number, priceThen: number, priceLater: number, interest: number, years: number): number {
  return amount * (priceLater / priceThen - 1) - amount * interest * years;
}
