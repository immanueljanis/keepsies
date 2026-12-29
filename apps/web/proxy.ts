import { NextResponse, type NextRequest } from "next/server.js";

export function proxy({ nextUrl, headers: received }: NextRequest) {
  const target = new URL(process.env.API_ORIGIN ?? "http://127.0.0.1:4000");
  target.pathname = nextUrl.pathname;
  target.search = nextUrl.search;
  const headers = new Headers(received);
  headers.set("x-client-ip", received.get("x-real-ip") ?? "");
  headers.set("x-web-secret", process.env.WEB_SECRET ?? "");
  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/api/:path*" };
