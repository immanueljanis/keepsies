import { createHash, timingSafeEqual } from "node:crypto";

const digest = (text: string) => createHash("sha256").update(text).digest();

export const isFromWeb = (headers: Headers, secret: string) => timingSafeEqual(digest(headers.get("x-web-secret") ?? ""), digest(secret));

export const clientOf = (headers: Headers) => headers.get("x-client-ip") || "unknown";
