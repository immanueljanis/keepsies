import type { HttpBindings } from "@hono/node-server";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { isAddress, readBill } from "@keepsies/core/bill.ts";
import { signedInAs } from "@keepsies/core/history.ts";
import { shared } from "@keepsies/core/shared.ts";
import { clientOf, isFromWeb } from "./caller.ts";
import type { Db } from "./db.ts";
import { Refusal, STATUS } from "./errors.ts";
import { readHistory, saveBill } from "./history.ts";
import { createLimits } from "./limits.ts";
import { createRates } from "./rates.ts";
import { buyFrom } from "./sales.ts";
import { readTokenRequest, sendTestTokens } from "./test-tokens.ts";

const MAX_BODY = 4_096;
const EVENT_ID = /^\d{19}-\d{10}$/;

async function bodyOf(c: Context): Promise<Record<string, unknown>> {
  const body: unknown = await c.req.json().catch(() => null);
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

function refuse(c: Context, { code, message, retryAfter }: Refusal) {
  if (retryAfter !== null) c.header("Retry-After", String(retryAfter));
  return c.json({ error: { code, message } }, STATUS[code]);
}

interface Options {
  giveTokens?: typeof sendTestTokens;
  buy?: typeof buyFrom;
  rates?: ReturnType<typeof createRates>;
  webSecret?: string;
  now?: () => number;
}

export function createApp(db: Db, { giveTokens = sendTestTokens, buy = buyFrom, rates = createRates(), webSecret, now }: Options = {}) {
  const app = new Hono<{ Bindings: Partial<HttpBindings>; Variables: { client: string } }>();
  const take = createLimits(now);

  app.use("/api/*", async (c, next) => {
    const { headers } = c.req.raw;
    if (webSecret && !isFromWeb(headers, webSecret)) throw new Refusal("NOT_ALLOWED", "Use the Keepsies website.");
    c.set("client", webSecret ? clientOf(headers) : (c.env?.incoming?.socket.remoteAddress ?? "unknown"));
    await next();
  });
  app.use("/api/*", bodyLimit({ maxSize: MAX_BODY, onError: (c) => refuse(c, new Refusal("INVALID_INPUT", "This request is too large.")) }));

  app.get("/health", (c) => c.json({ ok: true }));

  app.get("/api/rates", async (c) => {
    take("rates", c.var.client);
    c.header("Cache-Control", "max-age=60");
    return c.json(await shared("rates", rates));
  });

  app.post("/api/bills", async (c) => {
    take("bills", c.var.client);
    const bill = readBill((await bodyOf(c)) as Parameters<typeof readBill>[0]);
    if (!bill) throw new Refusal("INVALID_INPUT", "This bill is not complete.");
    await saveBill(db, bill);
    return c.body(null, 204);
  });

  app.get("/api/history", async (c) => {
    take("history", c.var.client);
    const owner = signedInAs(c.req.header("Authorization"));
    if (!owner) throw new Refusal("NOT_SIGNED_IN", "Sign in with your wallet again.");
    const before = c.req.query("before") ?? null;
    if (before !== null && !EVENT_ID.test(before)) throw new Refusal("INVALID_INPUT", "This page does not exist.");
    c.header("Cache-Control", "no-store");
    return c.json(await readHistory(db, owner, before));
  });

  app.post("/api/test-tokens", async (c) => {
    const { client } = c.var;
    take("tokenRequests", client);
    const request = readTokenRequest(await bodyOf(c));
    return c.json({ sent: await giveTokens(request, () => take("gifts", client)) });
  });

  app.post("/api/sales", async (c) => {
    const { client } = c.var;
    take("tokenRequests", client);
    const { address } = await bodyOf(c);
    if (typeof address !== "string" || !isAddress(address)) throw new Refusal("INVALID_INPUT", "Send the Stellar address that has the debt.");
    return c.json(await buy(address, () => take("sales", client)));
  });

  app.notFound((c) => refuse(c, new Refusal("NOT_FOUND", "There is nothing here.")));
  app.onError((error, c) => {
    if (error instanceof Refusal) return refuse(c, error);
    console.error("request failed", c.req.path, error.message);
    return refuse(c, new Refusal("UNAVAILABLE", "This is not available right now. Try again."));
  });
  return app;
}
