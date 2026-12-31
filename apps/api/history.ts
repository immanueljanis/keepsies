import type { NamedBill } from "@keepsies/core/bill.ts";
import type { HistoryItem, HistoryPage } from "@keepsies/core/history.ts";
import type { Sql } from "./db.ts";

const PAGE = 20;

const SAVE_BILL = `
  INSERT INTO bills (payee, order_id, amount, shop, note)
  SELECT $1, $2, $3::numeric, $4, $5
  WHERE NOT EXISTS (SELECT 1 FROM payments WHERE payee = $1 AND order_id = $2 AND amount = $3::numeric)
  ON CONFLICT DO NOTHING`;

const READ_HISTORY = `
  SELECT * FROM (
    (SELECT p.id, p.hash, p.at, CASE WHEN p.payee = p.buyer THEN 'cash_out' ELSE 'paid' END AS kind, p.amount::text AS amount,
        json_build_object('code', p.kept_code, 'decimals', p.kept_decimals, 'amount', p.locked::text, 'price', p.price::text) AS kept,
        '[]'::json AS returned, '[]'::json AS sold, NULLIF(p.payee, p.buyer) AS party, b.shop, b.note
      FROM payments p LEFT JOIN bills b ON (b.payee, b.order_id, b.amount) = (p.payee, p.order_id, p.amount)
      WHERE p.buyer = $1 AND ($2::text IS NULL OR p.id < $2)
      ORDER BY p.id DESC LIMIT $3)
    UNION ALL
    (SELECT p.id, p.hash, p.at, 'received', p.amount::text, NULL, '[]'::json, '[]'::json, p.buyer, b.shop, b.note
      FROM payments p LEFT JOIN bills b ON (b.payee, b.order_id, b.amount) = (p.payee, p.order_id, p.amount)
      WHERE p.payee = $1 AND p.buyer <> $1 AND ($2::text IS NULL OR p.id < $2)
      ORDER BY p.id DESC LIMIT $3)
    UNION ALL
    (SELECT min(id), hash, min(at), CASE WHEN bool_or(kind = 'protected') THEN 'protected' ELSE 'repaid' END, COALESCE(sum(amount) FILTER (WHERE kind = 'repaid'), 0)::text, NULL,
        COALESCE(json_agg(json_build_object('code', asset_code, 'decimals', asset_decimals, 'amount', amount::text) ORDER BY id)
          FILTER (WHERE kind = 'returned' AND amount > 0), '[]'::json),
        COALESCE(json_agg(json_build_object('code', asset_code, 'decimals', asset_decimals, 'amount', amount::text) ORDER BY id)
          FILTER (WHERE kind IN ('sold', 'protected')), '[]'::json), NULL, NULL, NULL
      FROM (SELECT hash, kind, asset_code, asset_decimals, min(id) AS id, min(at) AS at, sum(amount) AS amount
        FROM repayments WHERE owner = $1 GROUP BY hash, kind, asset_code, asset_decimals) AS parts
      GROUP BY hash HAVING $2::text IS NULL OR min(id) < $2
      ORDER BY min(id) DESC LIMIT $3)
  ) AS mine ORDER BY id DESC LIMIT $3`;

const storable = (text: string) => text.replaceAll("\0", "");

export async function saveBill(db: Sql, { payee, order, amount, shop, note }: NamedBill): Promise<void> {
  await db.query(SAVE_BILL, [payee, order, amount.toString(), storable(shop), storable(note)]);
}

export async function readHistory(db: Sql, owner: string, before: string | null): Promise<HistoryPage> {
  const { rows } = await db.query(READ_HISTORY, [owner, before, PAGE + 1]);
  const items = rows.slice(0, PAGE) as HistoryItem[];
  return { items, next: rows.length > PAGE ? items[PAGE - 1].id : null };
}
