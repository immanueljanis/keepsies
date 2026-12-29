import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server.js";
import { proxy } from "./proxy.ts";

process.env.API_ORIGIN = "https://api.example.com";
process.env.WEB_SECRET = "web";
const send = (path: string, headers = {}) => proxy(new NextRequest(`https://keepsies.example.com${path}`, { headers })).headers;

test("the API gets the real address of the visitor, not one that the visitor wrote", () => {
  const headers = send("/api/history?before=1", { "x-real-ip": "1.1.1.1", "x-client-ip": "6.6.6.6", "x-web-secret": "fake", authorization: "Keepsies a" });
  assert.equal(headers.get("x-middleware-rewrite"), "https://api.example.com/api/history?before=1");
  assert.equal(headers.get("x-middleware-request-x-client-ip"), "1.1.1.1");
  assert.equal(headers.get("x-middleware-request-x-web-secret"), "web");
  assert.equal(headers.get("x-middleware-request-authorization"), "Keepsies a");
});

test("no path can send the secret to another host", () => {
  for (const path of ["/api/%2e%2e//evil.example/x", "//evil.example/api/x", "/api/..//evil.example"]) {
    assert.equal(new URL(send(path).get("x-middleware-rewrite")!).host, "api.example.com", path);
  }
});
