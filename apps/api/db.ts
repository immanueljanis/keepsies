import pg from "pg";

export interface Sql {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}
export interface Db extends Sql {
  transaction<T>(run: (tx: Sql) => Promise<T>): Promise<T>;
}

const SCHEMA_LOCK = 7_301;
const POOL = {
  max: 10,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 5_000,
  query_timeout: 5_000,
  idle_in_transaction_session_timeout: 5_000,
  keepAlive: true,
};

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS bills (
    payee text NOT NULL,
    order_id text NOT NULL,
    amount numeric(39) NOT NULL,
    shop text NOT NULL,
    note text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (payee, order_id, amount)
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id text COLLATE "C" PRIMARY KEY,
    hash text NOT NULL,
    at timestamptz NOT NULL,
    payee text NOT NULL,
    order_id text NOT NULL,
    amount numeric(39) NOT NULL,
    buyer text NOT NULL,
    kept_code text NOT NULL,
    kept_decimals integer NOT NULL,
    locked numeric(39) NOT NULL,
    price numeric(39) NOT NULL,
    UNIQUE (payee, order_id, amount)
  )`,
  "CREATE INDEX IF NOT EXISTS payments_by_buyer ON payments (buyer, id)",
  "CREATE INDEX IF NOT EXISTS payments_by_payee ON payments (payee, id)",
  `CREATE TABLE IF NOT EXISTS repayments (
    id text COLLATE "C" PRIMARY KEY,
    hash text NOT NULL,
    at timestamptz NOT NULL,
    owner text NOT NULL,
    kind text NOT NULL,
    asset_code text NOT NULL,
    asset_decimals integer NOT NULL,
    amount numeric(39) NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS repayments_by_owner ON repayments (owner, id)",
  "CREATE INDEX IF NOT EXISTS repayments_by_hash ON repayments (hash)",
  `DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'repayments_kinds' AND pg_get_constraintdef(oid) LIKE '%protected%') THEN
      ALTER TABLE repayments DROP CONSTRAINT IF EXISTS repayments_kind_check;
      ALTER TABLE repayments DROP CONSTRAINT IF EXISTS repayments_kinds;
      ALTER TABLE repayments ADD CONSTRAINT repayments_kinds CHECK (kind IN ('repaid', 'returned', 'sold', 'protected'));
    END IF;
  END $$`,
  `CREATE TABLE IF NOT EXISTS protections (
    owner text PRIMARY KEY,
    at_bps integer NOT NULL,
    round integer NOT NULL,
    assets text[] NOT NULL,
    permit text NOT NULL,
    until_ledger integer NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS progress (
    contract text PRIMARY KEY,
    cursor text COLLATE "C" NOT NULL
  )`,
];

export function applySchema(db: Db): Promise<void> {
  return db.transaction(async (tx) => {
    await tx.query("SELECT pg_advisory_xact_lock($1)", [SCHEMA_LOCK]);
    for (const statement of SCHEMA) await tx.query(statement);
  });
}

export function connect(url: string): Db & { close(): Promise<void> } {
  const pool = new pg.Pool({ connectionString: url, ...POOL });
  pool.on("error", (error) => console.error("database connection lost", error.name));
  return {
    query: (text, params) => pool.query(text, params),
    async transaction(run) {
      const client = await pool.connect();
      let broken = false;
      const markBroken = () => void (broken = true);
      client.on("error", markBroken);
      try {
        await client.query("BEGIN");
        const result = await run(client);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(markBroken);
        throw error;
      } finally {
        client.off("error", markBroken);
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}
