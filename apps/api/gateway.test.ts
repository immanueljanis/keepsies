import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import gateway, { type Env } from "./gateway.ts";

const SECRET = "web";

test("the gateway passes requests of the website on, and refuses the rest itself", async () => {
  const seen: { path?: string; client?: unknown; secret?: unknown; body: string }[] = [];
  const keys: string[] = [];
  const backend = createServer(async (request, response) => {
    const body = (await request.toArray()).join("");
    seen.push({ path: request.url, client: request.headers["x-client-ip"], secret: request.headers["x-web-secret"], body });
    response.writeHead(429, { "Retry-After": "60" }).end("{}");
  });
  await new Promise<void>((resolve) => backend.listen(0, "127.0.0.1", resolve));
  const env = { WEB_SECRET: SECRET, BACKEND_ORIGIN: `http://127.0.0.1:${(backend.address() as AddressInfo).port}`, FLOOD: { limit: async ({ key }: { key: string }) => ({ success: keys.push(key) > 0 }) } };
  const call = (change: Partial<Env> = {}, secret = SECRET) =>
    gateway.fetch(new Request("https://gateway.test/api/bills?a=1", { method: "POST", headers: { "x-web-secret": secret, "x-client-ip": "1.1.1.1" }, body: "hi" }), { ...env, ...change });

  const answer = await call();
  assert.deepEqual([answer.status, answer.headers.get("Retry-After")], [429, "60"]);
  assert.deepEqual(seen, [{ path: "/api/bills?a=1", client: "1.1.1.1", secret: SECRET, body: "hi" }]);
  assert.deepEqual(keys, ["1.1.1.1"]);
  assert.equal((await call({}, "wrong")).status, 403);
  assert.equal((await call({ WEB_SECRET: undefined })).status, 503);
  for (const BACKEND_ORIGIN of [undefined, "api.example.com"]) assert.equal((await call({ BACKEND_ORIGIN })).status, 503);
  assert.equal((await call({ FLOOD: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal(seen.length, 1);
  await new Promise((resolve) => {
    backend.close(resolve);
    backend.closeAllConnections();
  });
  assert.equal((await call()).status, 503);
});
