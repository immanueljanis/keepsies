import { Keypair } from "@stellar/stellar-sdk";
import type { Signer } from "@keepsies/core/chain.ts";

/** The wallet that gives the test tokens and writes the test prices, or null when its key is not set. */
export function treasury(): Signer | null {
  const secret = process.env.TREASURY_SECRET;
  if (!secret) return null;
  const key = Keypair.fromSecret(secret);
  return { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs one job of the treasury at a time: two transactions from one account at the same moment would use the same number. */
export function inTurn<T>(run: () => Promise<T>): Promise<T> {
  const turn = queue.then(run);
  queue = turn.catch(() => null);
  return turn;
}
