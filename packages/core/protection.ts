import { Address, Operation, authorizeInvocation, xdr } from "@stellar/stellar-sdk";
import { BLEND, EVERYTHING, address, i128, invoke, read, rehearse, server, submit, submitArgs, type PoolRequest, type Signer } from "./chain.ts";
import { BLEND_POOL, GUARD, MOST_LENT_BPS, MOST_PER_SALE, PASSPHRASE, TOKENS } from "./config.ts";
import { REPAY_MARGIN, safety, saleFor, valueOf, type Sale, type Wallet } from "./position.ts";
import { invocation } from "./sale.ts";

const USDC = TOKENS.USDC.contract;
/** About 170 days. Stellar keeps a signed permission for 180 days at most. */
const VALID_LEDGERS = 2_937_600;
export const TOO_EARLY = 3001;
export const STOPPED = 3002;
export const NO_PRICE = 3003;

/** What an owner allows long before it happens. The amounts are not in it, because the contract works them out at the price of that moment. */
export interface Terms {
  /** The debt, in ten thousandths of the locked value, from which the sale is allowed. */
  at: number;
  /** One permission of each round works once. A stop ends the round. */
  round: number;
  /** Every locked asset, the one to sell first in front. */
  assets: string[];
}
export interface Protection extends Terms {
  owner: string;
  /** The signed permission. */
  permit: string;
}
/** `hash` is the sale, when prices fell far enough already. */
export type ProtectionAnswer = { on: true } | { on: false; hash: string };

const lockedIn = (wallet: Wallet) => wallet.kept.filter(({ saved }) => saved > 0n);
const shareOf = ({ debtValue, collateralValue }: Wallet) => (Number(debtValue) * 10_000) / Number(collateralValue);

/**
 * How far prices can fall before Auto-protect sells: early, in the middle and late. Every level is above the share that
 * Keepsies lends, so a new payment never causes a sale, and below the one from which the pool can sell.
 */
export function levels(wallet: Wallet): number[] {
  const { fall } = safety(wallet);
  const share = shareOf(wallet);
  const least = Math.max(0, 1 - share / MOST_LENT_BPS);
  const parts = fall - least > 0.3 ? 20 : 100;
  const steps = [0.25, 0.5, 0.75].map((part) => Math.round((least + (fall - least) * part) * parts) / parts);
  return [...new Set(steps)].filter((step) => share / (1 - step) > MOST_LENT_BPS && 1 - step > (1 - fall) * 1.02);
}

export const termsFor = (wallet: Wallet, fall: number, round: number): Terms => ({
  at: Math.ceil(shareOf(wallet) / (1 - fall)),
  round,
  assets: lockedIn(wallet).sort((a, b) => Number(valueOf(b, b.saved) - valueOf(a, a.saved))).map(({ contract }) => contract),
});

/** How far prices can fall from now until Auto-protect sells. */
export const fallUntil = (wallet: Wallet, at: number) => Math.max(0, 1 - shareOf(wallet) / at);

/** The wallet as a permission sees it: assets that were locked later are not in it. */
export const listedIn = (wallet: Wallet, { assets }: Terms): Wallet => ({ ...wallet, kept: wallet.kept.filter(({ contract }) => assets.includes(contract)) });

/** What it sells when every price is `fall` lower than now. */
export function salesAfter(wallet: Wallet, fall: number): Sale[] {
  const lower = (price: bigint) => BigInt(Math.floor(Number(price) * (1 - fall)));
  return saleFor({ ...wallet, kept: wallet.kept.map((asset) => ({ ...asset, price: lower(asset.price) })) }) ?? [];
}

/** The call fails when a listed asset is not locked, when the debt is too large, or when the listed assets do not pay for it. */
export function covers(terms: Terms, wallet: Wallet): boolean {
  const listed = listedIn(wallet, terms);
  const isLocked = lockedIn(listed).length === terms.assets.length;
  return isLocked && wallet.debt + REPAY_MARGIN <= MOST_PER_SALE && salesAfter(listed, fallUntil(wallet, terms.at)).length > 0;
}

const u32 = (value: number) => xdr.ScVal.scvU32(value);
const listOf = (contracts: string[]) => xdr.ScVal.scvVec(contracts.map(address));

function permissionOf(owner: string, { at, round, assets }: Terms): xdr.SorobanAuthorizedInvocation {
  const requests: PoolRequest[] = [[BLEND.repay, USDC, MOST_PER_SALE], ...assets.map((asset): PoolRequest => [BLEND.withdrawCollateral, asset, EVERYTHING])];
  return invocation(GUARD, "protect", [u32(at), u32(round), i128(MOST_PER_SALE), listOf(assets)], [invocation(BLEND_POOL, "submit", submitArgs(owner, GUARD, requests))]);
}

export const roundOf = (owner: string) => read<number>(GUARD, "round", address(owner));

export async function signProtection(signer: Signer, terms: Terms): Promise<Protection> {
  const { sequence } = await server.getLatestLedger();
  const permit = await authorizeInvocation({
    signer: (_, payload) => signer.signHash(payload),
    validUntilLedgerSeq: sequence + VALID_LEDGERS,
    invocation: permissionOf(signer.address, terms),
    publicKey: signer.address,
    networkPassphrase: PASSPHRASE,
  });
  return { ...terms, owner: signer.address, permit: permit.toXdr("base64") };
}

/** The last ledger in which a permission works, or null when it does not allow exactly these terms. Only the network checks the signature. */
export function validUntil({ owner, permit, ...terms }: Protection): number | null {
  try {
    const { credentials, rootInvocation } = xdr.SorobanAuthorizationEntry.fromXdr(permit, "base64");
    if (credentials.type !== "sorobanCredentialsAddressV2") return null;
    const { address: signer, signatureExpirationLedger } = credentials.addressV2;
    const same = rootInvocation.toXdr("base64") === permissionOf(owner, terms).toXdr("base64");
    return same && Address.fromScAddress(signer).toString() === owner ? signatureExpirationLedger : null;
  } catch {
    return null;
  }
}

function useOf(buyer: Signer, { owner, at, round, assets, permit }: Protection): xdr.Operation[] {
  const args = [address(buyer.address), address(owner), u32(at), u32(round), i128(MOST_PER_SALE), listOf(assets)];
  const payment = invocation(USDC, "transfer", [address(buyer.address), address(GUARD), i128(MOST_PER_SALE)]);
  const auth = [
    new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: invocation(GUARD, "protect", args, [payment]),
    }),
    xdr.SorobanAuthorizationEntry.fromXdr(permit, "base64"),
  ];
  return [Operation.invokeContractFunction({ contract: GUARD, function: "protect", args, auth })];
}

/** Checks a permission with its signature, and sends nothing. Fails with `TOO_EARLY` as long as prices did not fall far enough. */
export const tryProtection = (buyer: Signer, protection: Protection) => rehearse(buyer, useOf(buyer, protection));

/** Uses a permission: `buyer` repays the debt and gets assets of the same value. */
export const protect = (buyer: Signer, protection: Protection): Promise<string> => submit(buyer, useOf(buyer, protection), { simulate: true });

export const stopProtection = (signer: Signer) => invoke(signer, GUARD, "stop", address(signer.address));
