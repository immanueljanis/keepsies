import { KeepsiesError } from "@keepsies/core/chain.ts";

const TIMEOUT_MS = 90_000;

export async function callApi<T>(path: string, init: RequestInit, failure: string): Promise<T> {
  const response = await fetch(path, { signal: AbortSignal.timeout(TIMEOUT_MS), ...init }).catch(() => null);
  const body = response?.status === 204 ? {} : await response?.json().catch(() => null);
  if (!response?.ok || !body) throw new KeepsiesError(body?.error?.message ?? failure, null);
  return body;
}

export const postJson = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
