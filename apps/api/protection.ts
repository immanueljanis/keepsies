import { isAddress } from "@keepsies/core/bill.ts";
import { KeepsiesError, address, read, server } from "@keepsies/core/chain.ts";
import { KEEPSIES, MOST_LENT_BPS } from "@keepsies/core/config.ts";
import { NO_PRICE, TOO_EARLY, protect, roundOf, tryProtection, validUntil, type Protection, type ProtectionAnswer, type Terms } from "@keepsies/core/protection.ts";
import type { Sql } from "./db.ts";
import { Refusal } from "./errors.ts";
import { inTurn, treasury } from "./treasury.ts";

const AT_ONCE = 5;
const NO_FUNDS = 10;
const SAVE = `
  INSERT INTO protections (owner, at_bps, round, assets, permit, until_ledger) VALUES ($1, $2, $3, $4, $5, $6)
  ON CONFLICT (owner) DO UPDATE SET at_bps = $2, round = $3, assets = $4, permit = $5, until_ledger = $6`;
const COLUMNS = 'owner, at_bps AS "at", round, assets, permit';

/** Uses one permission and gives the transaction, or null when prices did not fall far enough. */
type Use = (protection: Protection) => Promise<string | null>;

/** The parts of Stellar that the watch needs. */
export interface Watched {
  ledger(): Promise<number>;
  isDue(protection: Protection): Promise<boolean>;
  round(owner: string): Promise<number>;
  use: Use;
}

export const useIt: Use = async (protection) => {
  const buyer = treasury();
  if (!buyer) throw new Refusal("CONFIG_MISSING", "Auto-protect is not available right now.");
  const run = tryProtection(buyer, protection).then(() => inTurn(() => protect(buyer, protection)));
  return run.catch((error) => {
    if (!(error instanceof KeepsiesError)) throw error;
    if (error.code === TOO_EARLY) return null;
    if (error.code === NO_FUNDS) throw new Refusal("UPSTREAM_ERROR", "Our test wallet is out of dollars. Try again later.");
    throw new Refusal(error.code === null || error.code === NO_PRICE ? "UPSTREAM_ERROR" : "INVALID_INPUT", error.message);
  });
};

export const stellar: Watched = {
  ledger: async () => (await server.getLatestLedger()).sequence,
  async isDue({ owner, at }) {
    const { collateral, debt } = await read<{ collateral: bigint; debt: bigint }>(KEEPSIES, "standing", address(owner));
    return debt > 0n && debt * 10_000n >= collateral * BigInt(at);
  },
  round: roundOf,
  use: useIt,
};

const isCount = (value: unknown, most: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most;

/** Only the shape and the terms. Stellar checks the signature when the permission is tried for the first time. */
export function readProtection({ owner, at, round, assets, permit }: Record<string, unknown>): { protection: Protection; until: number } {
  const isList = Array.isArray(assets) && assets.length > 0 && assets.every((asset) => typeof asset === "string");
  if (typeof owner === "string" && isAddress(owner) && isCount(at, 10_000) && at > 0 && isCount(round, 2 ** 31 - 1) && isList && typeof permit === "string") {
    const protection = { owner, at, round, assets, permit };
    const until = validUntil(protection);
    if (until !== null) return { protection, until };
  }
  throw new Refusal("INVALID_INPUT", "This is not a permission for Auto-protect. Turn it on again.");
}

/** Tries the permission once. That proves the signature, and it sells now if prices fell far enough already. */
export async function turnOn(db: Sql, { protection, until }: ReturnType<typeof readProtection>, use: Use = useIt): Promise<ProtectionAnswer> {
  const { owner, at, round, assets, permit } = protection;
  const hash = await use(protection);
  if (hash !== null) return { on: false, hash };
  if (at <= MOST_LENT_BPS) throw new Refusal("INVALID_INPUT", "The next payment would already cause a sale at this level. Choose a later one.");
  await db.query(SAVE, [owner, at, round, assets, permit, until]);
  return { on: true };
}

export async function readTerms(db: Sql, owner: string): Promise<Terms | null> {
  const { rows } = await db.query('SELECT at_bps AS "at", round, assets FROM protections WHERE owner = $1', [owner]);
  return (rows[0] as Terms | undefined) ?? null;
}

async function watchOne(db: Sql, chain: Watched, protection: Protection): Promise<void> {
  if (!(await chain.isDue(protection))) return;
  const isOver = (await chain.round(protection.owner)) !== protection.round;
  const hash = isOver ? null : await chain.use(protection);
  if (hash !== null) console.log(`protection: sold for ${protection.owner}, ${hash}`);
  if (isOver || hash !== null) await db.query("DELETE FROM protections WHERE owner = $1 AND permit = $2", [protection.owner, protection.permit]);
}

/** Uses every permission whose time has come. One that fails stays, and does not stop the others. */
export async function protectAll(db: Sql, chain: Watched = stellar): Promise<void> {
  await db.query("DELETE FROM protections WHERE until_ledger < $1", [await chain.ledger()]);
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM protections ORDER BY owner`);
  const waiting = rows as Protection[];
  const worker = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { owner } = next;
      await watchOne(db, chain, next).catch((error) => console.error(`protection: failed for ${owner}`, error instanceof Error ? error.message : ""));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
}
