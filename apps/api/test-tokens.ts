import { Operation } from "@stellar/stellar-sdk";
import { isAddress } from "@keepsies/core/bill.ts";
import { balanceOf, canReceiveDollars, getWallet, send, type Signer } from "@keepsies/core/chain.ts";
import { TOKENS, UNIT, type TokenCode } from "@keepsies/core/config.ts";
import { toText } from "@keepsies/core/money.ts";
import { missingToRepay } from "@keepsies/core/position.ts";
import { Refusal } from "./errors.ts";
import { within, type Reserve } from "./limits.ts";
import { inTurn, treasury } from "./treasury.ts";

/** CETES and TESOURO come from Etherfuse, so our stock of them is small and their gifts are too. The others are our own copies. */
const GIFTS = { CETES: 150n * UNIT, TESOURO: 10n * UNIT, EURC: 20n * UNIT, USTRY: 20n * UNIT, PYUSD: 20n * UNIT, BTC: UNIT / 2_000n, ETH: (15n * UNIT) / 1_000n };
const MAX_DOLLARS = 25n * UNIT;
const INTEREST_ROOM = UNIT / 20n;

type Kind = "assets" | "dollars";
export interface TokenRequest {
  address: string;
  kind: Kind;
}
type Gift = { asset: TokenCode; amount: bigint };
type GiftCode = keyof typeof GIFTS;
export type Sent = { asset: string; amount: string }[];

const NOT_READY = {
  assets: "Test assets are not ready yet. Try again later.",
  dollars: "Test dollars are not ready yet. Try again later.",
};

/** The gifts for one wallet: every asset that it has none of, as long as the giver still has enough. `free` is null when the wallet cannot receive the asset yet. */
export function chooseGifts(assets: { asset: GiftCode; free: bigint | null; saved: bigint; stock: bigint }[]): Gift[] {
  if (assets.some(({ free }) => free === null)) throw new Refusal("WALLET_NOT_READY", "This wallet is not ready yet. Try again in a moment.");
  const empty = assets.filter(({ free, saved }) => free === 0n && saved === 0n);
  const gifts = empty.filter(({ asset, stock }) => stock >= GIFTS[asset]);
  if (gifts.length < empty.length) console.error("test tokens: some assets ran out", empty.filter((asset) => !gifts.includes(asset)).map(({ asset }) => asset).join(", "));
  if (empty.length > 0 && gifts.length === 0) throw new Refusal("UPSTREAM_ERROR", NOT_READY.assets);
  return gifts.map(({ asset }) => ({ asset, amount: GIFTS[asset] }));
}

async function giftsFor(giver: string, address: string, kind: Kind): Promise<Gift[]> {
  const wallet = await getWallet(address);
  if (kind === "assets") {
    const assets = (Object.keys(GIFTS) as GiftCode[]).map(async (asset) => {
      const { contract } = TOKENS[asset];
      const [free, stock] = await Promise.all([balanceOf(contract, address), balanceOf(contract, giver)]);
      return { asset, free, stock: stock ?? 0n, saved: wallet.kept.find((kept) => kept.contract === contract)?.saved ?? 0n };
    });
    return chooseGifts(await Promise.all(assets));
  }
  const missing = missingToRepay(wallet);
  if (missing === 0n) return [];
  return [{ asset: "USDC", amount: missing + INTEREST_ROOM > MAX_DOLLARS ? MAX_DOLLARS : missing + INTEREST_ROOM }];
}

async function give(giver: Signer, { address, kind }: TokenRequest, reserve: Reserve): Promise<Sent> {
  if (!(await canReceiveDollars(address))) throw new Refusal("WALLET_NOT_READY", "This wallet is not ready. Set it up first.");
  const gifts = (await giftsFor(giver.address, address, kind)).map(({ asset, amount }) => ({ asset, amount: toText(amount) }));
  if (gifts.length === 0) return [];
  await within(reserve, () => send(giver, gifts.map(({ asset, amount }) => Operation.payment({ destination: address, asset: TOKENS[asset].asset, amount }))));
  return gifts;
}

export function readTokenRequest({ address, kind }: { address?: unknown; kind?: unknown }): TokenRequest {
  if (typeof address !== "string" || !isAddress(address) || (kind !== "assets" && kind !== "dollars")) {
    throw new Refusal("INVALID_INPUT", "Send a Stellar address and a kind: assets or dollars.");
  }
  return { address, kind };
}

export async function sendTestTokens(request: TokenRequest, reserve: Reserve): Promise<Sent> {
  const giver = treasury();
  if (!giver) throw new Refusal("CONFIG_MISSING", NOT_READY[request.kind]);
  return inTurn(() => give(giver, request, reserve)).catch((error) => {
    if (error instanceof Refusal) throw error;
    console.error("test tokens failed", error instanceof Error ? error.message : "unknown");
    throw new Refusal("UPSTREAM_ERROR", "The test account could not send tokens. Try again.");
  });
}
