import { Keypair, Operation } from "@stellar/stellar-sdk";
import { isAddress } from "@keepsies/core/bill.ts";
import { balanceOf, canReceiveDollars, getWallet, send, type Signer } from "@keepsies/core/chain.ts";
import { TOKENS, UNIT } from "@keepsies/core/config.ts";
import { toText } from "@keepsies/core/money.ts";
import { missingToRepay } from "@keepsies/core/position.ts";
import { Refusal } from "./errors.ts";
import { within, type Reserve } from "./limits.ts";

const BONDS = { CETES: 300n * UNIT, TESOURO: 40n * UNIT };
const MAX_DOLLARS = 25n * UNIT;
const INTEREST_ROOM = UNIT / 20n;

type Kind = "bonds" | "dollars";
export interface TokenRequest {
  address: string;
  kind: Kind;
}
type Gift = { asset: "CETES" | "TESOURO" | "USDC"; amount: bigint };
export type Sent = { asset: string; amount: string }[];

let queue: Promise<unknown> = Promise.resolve();

async function giftsFor(address: string, kind: Kind): Promise<Gift[]> {
  const wallet = await getWallet(address);
  if (kind === "bonds") {
    const gifts = (["CETES", "TESOURO"] as const).map(async (asset) => {
      const { contract } = TOKENS[asset];
      const holds = ((await balanceOf(contract, address)) ?? 0n) > 0n || wallet.kept.some((kept) => kept.contract === contract && kept.saved > 0n);
      return holds ? [] : [{ asset, amount: BONDS[asset] }];
    });
    return (await Promise.all(gifts)).flat();
  }
  const missing = missingToRepay(wallet);
  if (missing === 0n) return [];
  return [{ asset: "USDC", amount: missing + INTEREST_ROOM > MAX_DOLLARS ? MAX_DOLLARS : missing + INTEREST_ROOM }];
}

async function give(treasury: Signer, { address, kind }: TokenRequest, reserve: Reserve): Promise<Sent> {
  if (!(await canReceiveDollars(address))) throw new Refusal("WALLET_NOT_READY", "This wallet is not ready. Set it up first.");
  const gifts = (await giftsFor(address, kind)).map(({ asset, amount }) => ({ asset, amount: toText(amount) }));
  if (gifts.length === 0) return [];
  await within(reserve, () => send(treasury, gifts.map(({ asset, amount }) => Operation.payment({ destination: address, asset: TOKENS[asset].asset, amount }))));
  return gifts;
}

const NOT_READY = {
  bonds: "Test bonds are not ready yet. Pay with your XLM for now.",
  dollars: "Test dollars are not ready yet. Try again later.",
};

function treasurySigner(kind: Kind): Signer {
  const secret = process.env.TREASURY_SECRET;
  if (!secret) throw new Refusal("CONFIG_MISSING", NOT_READY[kind]);
  const key = Keypair.fromSecret(secret);
  return { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
}

export function readTokenRequest({ address, kind }: { address?: unknown; kind?: unknown }): TokenRequest {
  if (typeof address !== "string" || !isAddress(address) || (kind !== "bonds" && kind !== "dollars")) {
    throw new Refusal("INVALID_INPUT", "Send a Stellar address and a kind: bonds or dollars.");
  }
  return { address, kind };
}

export async function sendTestTokens(request: TokenRequest, reserve: Reserve): Promise<Sent> {
  const treasury = treasurySigner(request.kind);
  const turn = queue.then(() => give(treasury, request, reserve));
  queue = turn.catch(() => null);
  return turn.catch((error) => {
    if (error instanceof Refusal) throw error;
    console.error("test tokens failed", error instanceof Error ? error.message : "unknown");
    throw new Refusal("UPSTREAM_ERROR", "The test account could not send tokens. Try again.");
  });
}
