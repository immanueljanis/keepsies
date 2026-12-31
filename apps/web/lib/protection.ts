"use client";

import { useCallback } from "react";
import { KeepsiesError, getWallet, type Signer } from "@keepsies/core/chain.ts";
import type { Wallet } from "@keepsies/core/position.ts";
import { roundOf, signProtection, termsFor, type ProtectionAnswer, type Terms } from "@keepsies/core/protection.ts";
import { callApi, postJson } from "./api.ts";
import { proofOf } from "./history.ts";
import { usePolled } from "./session.ts";

const NOT_NOW = "Auto-protect is not available right now.";

/** What is on, or null. The round on Stellar decides, because the owner can also stop it without us. */
export function useProtection(signer: Signer) {
  const read = useCallback(async () => {
    const headers = { Authorization: await proofOf(signer) };
    const [{ terms }, round] = await Promise.all([callApi<{ terms: Terms | null }>("/api/protection", { headers }, NOT_NOW), roundOf(signer.address)]);
    return { terms: terms?.round === round ? terms : null };
  }, [signer]);
  return usePolled(signer.address, read);
}

/** Turns it on. With `now` it acts as if prices already fell: it sells and repays at once. */
export async function turnOn(signer: Signer, fall: number | "now"): Promise<{ before: Wallet; answer: ProtectionAnswer }> {
  const [before, round] = await Promise.all([getWallet(signer.address), roundOf(signer.address)]);
  if (before.debt === 0n) throw new KeepsiesError("You owe nothing any more.", null);
  const terms = fall === "now" ? { ...termsFor(before, 0, round), at: 1 } : termsFor(before, fall, round);
  const permission = await signProtection(signer, terms);
  return { before, answer: await callApi<ProtectionAnswer>("/api/protection", postJson(permission), "Auto-protect did not answer. Look at your history before you try again.") };
}
