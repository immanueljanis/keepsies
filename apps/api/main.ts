import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { applySchema, connect } from "./db.ts";
import { follow } from "./indexer.ts";
import { keepPricesFresh } from "./prices.ts";
import { protectAll } from "./protection.ts";
import { treasury } from "./treasury.ts";

const STOP_LIMIT_MS = 8_000;
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is missing. See apps/api/.env.example.");
const webSecret = process.env.WEB_SECRET;
if (!webSecret) console.warn("WEB_SECRET is missing. All visitors of a public site would share one limit.");

const db = connect(url);
await applySchema(db);
const stopping = new AbortController();
const signer = treasury();
if (!signer) console.warn("TREASURY_SECRET is missing. There are no test tokens, and the prices of the test pool get old.");
let isWatching = false;
const watch = async () => {
  if (isWatching) return;
  isWatching = true;
  await protectAll(db).catch((error) => console.error("protection: the watch failed", error instanceof Error ? error.message : ""));
  isWatching = false;
};
if (signer) void keepPricesFresh(signer, stopping.signal, () => void watch());
const following = follow(db, stopping.signal);
const server = serve({ fetch: createApp(db, { webSecret }).fetch, port: Number(process.env.PORT ?? 4000) }, ({ port }) => console.log(`API listening on port ${port}`));

async function stop() {
  if (stopping.signal.aborted) return;
  stopping.abort();
  setTimeout(() => process.exit(1), STOP_LIMIT_MS).unref();
  await Promise.all([new Promise((resolve) => server.close(resolve)), following]);
  await db.close();
  process.exit(0);
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
