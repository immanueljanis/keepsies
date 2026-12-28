import { NextResponse, type NextRequest } from "next/server";

export function proxy({ nextUrl }: NextRequest) {
  return NextResponse.rewrite(new URL(nextUrl.pathname + nextUrl.search, process.env.API_ORIGIN ?? "http://127.0.0.1:4000"));
}

export const config = { matcher: "/api/:path*" };
