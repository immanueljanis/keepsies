"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { KeepsiesError, getWallet, messageOf, prepareWallet, type Signer } from "@keepsies/core/chain.ts";
import type { Wallet } from "@keepsies/core/position.ts";
import { store, useStored } from "./store.ts";

export type Role = "buyer" | "shop";
const REFRESH_MS = 15_000;
const testKey = (role: Role) => `keepsies.test-key.${role}`;

export function useSigner(role: Role): Signer | null {
  const secret = useStored(testKey(role));
  return useMemo(() => {
    if (!secret) return null;
    const key = Keypair.fromSecret(secret);
    return { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
  }, [secret]);
}

export async function createTestWallet(role: Role): Promise<string> {
  const key = Keypair.random();
  const signer: Signer = { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
  await prepareWallet(signer);
  const earlier = localStorage.getItem(testKey(role));
  if (earlier) return Keypair.fromSecret(earlier).publicKey();
  store(testKey(role), key.secret());
  return signer.address;
}

export const forgetTestWallet = (role: Role) => store(testKey(role), null);

export async function requestTestTokens(address: string, kind: "bonds" | "dollars"): Promise<{ asset: string; amount: string }[]> {
  const response = await fetch("/api/test-tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address, kind }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new KeepsiesError(body?.error?.message ?? "Test tokens are not available right now.", null);
  return body.sent;
}

interface WalletState {
  address: string;
  wallet: Wallet | null;
  error: string | null;
}

export function useWallet(address: string | undefined) {
  const [state, setState] = useState<WalletState | null>(null);
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    if (!address) return;
    const turn = ++latest.current;
    const result = await getWallet(address).then(
      (wallet) => ({ wallet, error: null }),
      (error) => ({ wallet: null, error: messageOf(error) }),
    );
    if (turn !== latest.current) return;
    setState((before) => ({ address, wallet: result.wallet ?? (before?.address === address ? before.wallet : null), error: result.error }));
  }, [address]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refresh();
      if (!stopped) timer = setTimeout(loop, REFRESH_MS);
    };
    timer = setTimeout(loop, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [refresh]);
  const current = state?.address === address ? state : null;
  return { wallet: current?.wallet ?? null, error: current?.error ?? null, refresh };
}

export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (label: string, action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(label);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      running.current = false;
      setBusy(null);
    }
  };
  return { busy, error, run };
}
