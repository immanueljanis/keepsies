"use client";

import { useCallback, useEffect, useState } from "react";
import type { NamedBill } from "@keepsies/core/bill.ts";
import { messageOf, type Signer } from "@keepsies/core/chain.ts";
import { joinHistory, signIn, type HistoryPage } from "@keepsies/core/history.ts";
import { callApi, postJson } from "./api.ts";

const REFRESH_MS = 5_000;

export const saveBill = ({ payee, amount, ...words }: NamedBill) =>
  callApi("/api/bills", postJson({ to: payee, amount: amount.toString(), ...words }), "The bill could not be saved.");

/** Shorter than the five minutes for which the API accepts a proof. */
const PROOF_MS = 2 * 60_000;
const proofs = new Map<string, { at: number; header: Promise<string> }>();

/** One proof serves many reads, because a Google wallet asks Privy for each signature. */
export function proofOf(signer: Signer): Promise<string> {
  const last = proofs.get(signer.address);
  if (last && Date.now() - last.at < PROOF_MS) return last.header;
  const header = signIn(signer);
  proofs.set(signer.address, { at: Date.now(), header });
  header.catch(() => proofs.delete(signer.address));
  return header;
}

async function readPage(signer: Signer, before?: string): Promise<HistoryPage> {
  const headers = { Authorization: await proofOf(signer) };
  return callApi(`/api/history${before ? `?before=${before}` : ""}`, { headers }, "Your history is not available right now.");
}

interface HistoryState extends HistoryPage {
  address: string;
  loaded: boolean;
  error: string | null;
}

const empty = (address: string): HistoryState => ({ address, items: [], next: null, loaded: false, error: null });

export function useHistory(signer: Signer) {
  const { address } = signer;
  const [state, setState] = useState(() => empty(address));
  const read = useCallback(
    async (before?: string) => {
      const page = await readPage(signer, before).catch(messageOf);
      setState((last) => {
        const now = last.address === signer.address ? last : empty(signer.address);
        return typeof page === "string" ? { ...now, error: page } : { ...now, ...joinHistory(now, page, before), loaded: true, error: null };
      });
    },
    [signer],
  );
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await read();
      if (!stopped) timer = setTimeout(loop, REFRESH_MS);
    };
    timer = setTimeout(loop, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [read]);
  const current = state.address === address ? state : null;
  const next = current?.next ?? null;
  return {
    items: current?.items ?? [],
    loaded: current?.loaded ?? false,
    error: current?.error ?? null,
    more: next ? () => read(next) : null,
  };
}
