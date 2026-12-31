import { setTimeout as pause } from "node:timers/promises";
import { scValToNative, xdr } from "@stellar/stellar-sdk";
import type { Bill } from "@keepsies/core/bill.ts";
import { address, getReceipt, server, tokenOf, type Receipt } from "@keepsies/core/chain.ts";
import { BLEND_POOL, GUARD, KEEPSIES, TOKENS, TREASURY } from "@keepsies/core/config.ts";
import type { Db, Sql } from "./db.ts";

const PAGE = 100;
const START_MARGIN = 20;
const POLL_MS = 4_000;
const RETRY_MS = 10_000;

export interface ChainEvent {
  id: string;
  hash: string;
  at: string;
  name: string;
  topics: unknown[];
  value: unknown;
}
export interface Chain {
  events(cursor: string | null): Promise<{ events: ChainEvent[]; cursor: string; done: boolean }>;
  receipt(bill: Bill): Promise<Receipt | null>;
  token(contract: string): Promise<{ code: string; decimals: number }>;
}

type Write = [text: string, params: unknown[]];

const SAVE_PAYMENT = `
  INSERT INTO payments (id, hash, at, payee, order_id, amount, buyer, kept_code, kept_decimals, locked, price)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
  ON CONFLICT DO NOTHING`;

const SAVE_REPAYMENT = `
  INSERT INTO repayments (id, hash, at, owner, kind, asset_code, asset_decimals, amount)
  SELECT $1, $2, $3::timestamptz, $4, $5, $6, $7::integer, $8::numeric
  WHERE EXISTS (SELECT 1 FROM payments WHERE buyer = $4)
  ON CONFLICT DO NOTHING`;

/** In a sale the collateral goes to the wallet that repaid, and not back to its owner. */
const MARK_SOLD = "UPDATE repayments SET kind = 'sold' WHERE hash = $1 AND kind = 'returned' AND owner <> $2";

/** For Auto-protect the pool gives everything to the guard. The guard sells a part, and only the rest goes back to the owner. */
const SAVE_PROTECTED = `
  WITH part AS (
    INSERT INTO repayments (id, hash, at, owner, kind, asset_code, asset_decimals, amount)
    SELECT $1, $2, $3::timestamptz, $4, 'protected', $5, $6::integer, $7::numeric
    WHERE EXISTS (SELECT 1 FROM payments WHERE buyer = $4)
    ON CONFLICT DO NOTHING RETURNING amount
  )
  UPDATE repayments SET amount = repayments.amount - part.amount FROM part
  WHERE hash = $2 AND owner = $4 AND kind = 'returned' AND asset_code = $5`;

const SAVE_PROGRESS = `
  INSERT INTO progress (contract, cursor) VALUES ($1, $2)
  ON CONFLICT (contract) DO UPDATE SET cursor = EXCLUDED.cursor WHERE progress.cursor < EXCLUDED.cursor`;

/** Dollars that the pool sends to our test wallet. Each sale has one, because the pool gives back what was too much. */
const CHANGE_BACK = [xdr.ScVal.scvSymbol("transfer"), address(BLEND_POOL), address(TREASURY)].map((topic) => topic.toXdr("base64"));

const ledgerOf = (cursor: string) => Number(BigInt(cursor.split("-")[0]) >> 32n);

export const stellar: Chain = {
  async events(cursor) {
    const { oldestLedger } = await server.getHealth();
    const known = cursor !== null && ledgerOf(cursor) > oldestLedger;
    if (cursor !== null && !known) console.error("history: Stellar no longer has some events that were not read in time");
    const filters = [
      { type: "contract" as const, contractIds: [KEEPSIES, BLEND_POOL, GUARD] },
      { type: "contract" as const, contractIds: [TOKENS.USDC.contract], topics: [[...CHANGE_BACK, "*"]] },
    ];
    const query = { filters, limit: PAGE };
    const page = await server.getEvents(known ? { ...query, cursor } : { ...query, startLedger: oldestLedger + START_MARGIN });
    const events = page.events.map(({ id, txHash, ledgerClosedAt, topic, value }) => {
      const [name, ...topics] = topic.map(scValToNative);
      return { id, hash: txHash, at: ledgerClosedAt, name: String(name), topics, value: scValToNative(value) };
    });
    return { events, cursor: page.cursor, done: events.length < PAGE && ledgerOf(page.cursor) >= page.latestLedger - 1 };
  },
  receipt: getReceipt,
  token: tokenOf,
};

async function paymentOf(chain: Chain, { id, hash, at, topics }: ChainEvent): Promise<Write> {
  const [payee, orderBytes, amount] = topics as [string, Uint8Array, bigint];
  const order = Buffer.from(orderBytes).toString("hex");
  const receipt = await chain.receipt({ payee, order, amount });
  if (!receipt) throw new Error(`no receipt for payment ${id}`);
  const { code, decimals } = await chain.token(receipt.kept);
  return [SAVE_PAYMENT, [id, hash, at, payee, order, amount.toString(), receipt.buyer, code, decimals, receipt.locked.toString(), receipt.price.toString()]];
}

async function repaymentOf(chain: Chain, { id, hash, at, topics, value }: ChainEvent, kind: "repaid" | "returned"): Promise<Write> {
  const [[contract, owner], [amount]] = [topics as [string, string], value as [bigint]];
  const { code, decimals } = await chain.token(contract);
  return [SAVE_REPAYMENT, [id, hash, at, owner, kind, code, decimals, amount.toString()]];
}

async function protectedOf(chain: Chain, { id, hash, at, topics, value }: ChainEvent): Promise<Write> {
  const [[owner, contract], { amount }] = [topics as [string, string], value as { amount: bigint }];
  const { code, decimals } = await chain.token(contract);
  return [SAVE_PROTECTED, [id, hash, at, owner, code, decimals, amount.toString()]];
}

async function writeOf(chain: Chain, event: ChainEvent): Promise<Write | null> {
  if (event.name === "paid") return paymentOf(chain, event);
  if (event.name === "repay" && event.topics[0] === TOKENS.USDC.contract) return repaymentOf(chain, event, "repaid");
  if (event.name === "withdraw_collateral") return repaymentOf(chain, event, "returned");
  if (event.name === "sold") return protectedOf(chain, event);
  if (event.name === "transfer" && event.topics[1] === TREASURY) return [MARK_SOLD, [event.hash, TREASURY]];
  return null;
}

async function cursorOf(db: Sql): Promise<string | null> {
  const { rows } = await db.query("SELECT cursor FROM progress WHERE contract = $1", [KEEPSIES]);
  return (rows[0] as { cursor: string } | undefined)?.cursor ?? null;
}

export async function sync(db: Db, chain: Chain = stellar): Promise<boolean> {
  const { events, cursor, done } = await chain.events(await cursorOf(db));
  const writes: Write[] = [];
  for (const event of events) {
    const write = await writeOf(chain, event);
    if (write) writes.push(write);
  }
  await db.transaction(async (tx) => {
    for (const [text, params] of writes) await tx.query(text, params);
    await tx.query(SAVE_PROGRESS, [KEEPSIES, cursor]);
  });
  return done;
}

export async function follow(db: Db, signal: AbortSignal): Promise<void> {
  while (!signal.aborted) {
    const wait = await sync(db).then(
      (done) => (done ? POLL_MS : 0),
      (error) => {
        console.error("history: reading the chain failed, trying again", error instanceof Error ? error.message : "");
        return RETRY_MS;
      },
    );
    await pause(wait, undefined, { signal }).catch(() => null);
  }
}
