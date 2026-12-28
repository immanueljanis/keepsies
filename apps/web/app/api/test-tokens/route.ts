import { Keypair, Operation, StrKey } from "@stellar/stellar-sdk";
import { balanceOf, canReceiveDollars, getWallet, send, type Signer } from "@keepsies/core/chain.ts";
import { TOKENS, UNIT } from "@keepsies/core/config.ts";
import { toText } from "@keepsies/core/money.ts";
import { missingToRepay } from "@keepsies/core/position.ts";

const BONDS = { CETES: 300n * UNIT, TESOURO: 40n * UNIT };
const MAX_DOLLARS = 25n * UNIT;
const INTEREST_ROOM = UNIT / 20n;
const STATUS = { INVALID_INPUT: 400, WALLET_NOT_READY: 409, UPSTREAM_ERROR: 502, CONFIG_MISSING: 503 };

type Kind = "bonds" | "dollars";
type Gift = { asset: "CETES" | "TESOURO" | "USDC"; amount: bigint };

class Refusal extends Error {
  code: keyof typeof STATUS;
  constructor(code: keyof typeof STATUS, message: string) {
    super(message);
    this.code = code;
  }
}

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

async function give(treasury: Signer, address: string, kind: Kind) {
  if (!(await canReceiveDollars(address))) throw new Refusal("WALLET_NOT_READY", "Set up this wallet first.");
  const gifts = (await giftsFor(address, kind)).map(({ asset, amount }) => ({ asset, amount: toText(amount) }));
  if (gifts.length > 0) await send(treasury, gifts.map(({ asset, amount }) => Operation.payment({ destination: address, asset: TOKENS[asset].asset, amount })));
  return gifts;
}

function treasurySigner(): Signer {
  const secret = process.env.TREASURY_SECRET;
  if (!secret) throw new Refusal("CONFIG_MISSING", "The test account is not set up on this server.");
  const key = Keypair.fromSecret(secret);
  return { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
}

export async function POST(request: Request) {
  try {
    const { address, kind } = (await request.json().catch(() => null)) ?? {};
    if (typeof address !== "string" || !StrKey.isValidEd25519PublicKey(address) || (kind !== "bonds" && kind !== "dollars")) {
      throw new Refusal("INVALID_INPUT", "Send a Stellar address and a kind: bonds or dollars.");
    }
    const treasury = treasurySigner();
    const turn = queue.then(() => give(treasury, address, kind));
    queue = turn.catch(() => null);
    return Response.json({ sent: await turn });
  } catch (error) {
    if (!(error instanceof Refusal)) console.error("test tokens failed", error instanceof Error ? error.message : "unknown");
    const { code, message } = error instanceof Refusal ? error : { code: "UPSTREAM_ERROR" as const, message: "The test account could not send tokens. Try again." };
    return Response.json({ error: { code, message } }, { status: STATUS[code] });
  }
}
