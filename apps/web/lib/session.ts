"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { balanceOf, getWallet, messageOf, prepareWallet, type Signer } from "@keepsies/core/chain.ts";
import { TOKENS } from "@keepsies/core/config.ts";
import { callApi, postJson } from "./api.ts";
import { googleSigner, useGoogle } from "./google.ts";
import { announce, store, subscribe, useStored } from "./store.ts";

export type Role = "buyer" | "shop";
const REFRESH_MS = 15_000;
const testKey = (role: Role) => `keepsies.test-key.${role}`;

export const hasTestWallet = () => localStorage.getItem(testKey("buyer")) !== null;

export function useSigner(role: Role): Signer | null {
  const secret = useStored(testKey(role));
  const google = useGoogle();
  const address = role === "buyer" ? google.address : null;
  const signingIn = role === "buyer" && google.step !== null;
  return useMemo(() => {
    if (address) return googleSigner(address);
    if (!secret || signingIn) return null;
    const key = Keypair.fromSecret(secret);
    return { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
  }, [secret, address, signingIn]);
}

export async function createTestWallet(role: Role): Promise<string> {
  const key = Keypair.random();
  const signer: Signer = { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
  await prepareWallet(signer);
  const earlier = localStorage.getItem(testKey(role));
  if (earlier) return Keypair.fromSecret(earlier).publicKey();
  store(testKey(role), key.secret());
  if (role === "buyer") void sendFirstGift(signer.address);
  return signer.address;
}

/** The new wallet that waits for its first test assets. A reload forgets it, and Home then offers the gift again. */
let waiting: string | null = null;

export async function sendFirstGift(address: string) {
  waiting = address;
  announce();
  await requestTestTokens(address, "assets").catch(() => null);
  if (waiting === address) waiting = null;
  announce();
}

export const useFirstGift = (address: string) => useSyncExternalStore(subscribe, () => waiting === address, () => false);

export async function requestTestTokens(address: string, kind: "assets" | "dollars"): Promise<{ asset: string; amount: string }[]> {
  const answer = await callApi<{ sent: { asset: string; amount: string }[] }>("/api/test-tokens", postJson({ address, kind }), "Test tokens did not arrive. Try again.");
  return answer.sent;
}

interface Polled<T> {
  address: string;
  value: T | null;
  error: string | null;
}

/** Reads now and every 15 seconds. `read` must stay the same function between renders. */
export function usePolled<T>(address: string, read: (address: string) => Promise<T>) {
  const [state, setState] = useState<Polled<T> | null>(null);
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const turn = ++latest.current;
    const result = await read(address).then(
      (value) => ({ value, error: null }),
      (error) => ({ value: null, error: messageOf(error) }),
    );
    if (turn !== latest.current) return;
    setState((before) => ({ address, value: result.value ?? (before?.address === address ? before.value : null), error: result.error }));
  }, [address, read]);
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
  return { value: current?.value ?? null, error: current?.error ?? null, refresh };
}

export function useWallet(address: string) {
  const { value: wallet, error, refresh } = usePolled(address, getWallet);
  const giftComing = useFirstGift(address);
  const wasComing = useRef(giftComing);
  useEffect(() => {
    if (wasComing.current && !giftComing) void refresh();
    wasComing.current = giftComing;
  }, [giftComing, refresh]);
  return { wallet, error, refresh };
}

const readDollars = async (address: string) => (await balanceOf(TOKENS.USDC.contract, address)) ?? 0n;

export function useDollars(address: string) {
  const { value: balance, error, refresh } = usePolled(address, readDollars);
  return { balance, error, refresh };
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
