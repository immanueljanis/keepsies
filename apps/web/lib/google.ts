"use client";

import { useSyncExternalStore } from "react";
import { KeepsiesError, type Signer } from "@keepsies/core/chain.ts";
import { announce, store, subscribe, useStored } from "./store.ts";

/** Without this ID the app offers only test wallets. */
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "";
const ADDRESS_KEY = "keepsies.google";
/** Only for this tab, and it survives the way to Google and back. Another tab must not end this sign-in. */
const STEP_KEY = "keepsies.google-step";
export type Step = "asked" | "opening";
const PAUSE_MS = 100;
const PATIENCE_MS = 30_000;
const LEAVE_MS = 5_000;
const NO_ANSWER = "Your Google wallet did not answer. Reload the page and try again.";
export const SIGNED_OUT = "You are signed out.";

/** Privy holds the key of the wallet and signs with it. The page never sees the key. */
export interface GoogleSession {
  address: string;
  sign: Signer["signHash"];
  signOut: () => Promise<void>;
}

let session: GoogleSession | null = null;
let clicked = false;
let problem: string | null = null;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const stepNow = () => sessionStorage.getItem(STEP_KEY) as Step | null;

function setStep(step: Step | null) {
  if (step) sessionStorage.setItem(STEP_KEY, step);
  else sessionStorage.removeItem(STEP_KEY);
  announce();
}

export function askGoogle() {
  clicked = true;
  problem = null;
  setStep("asked");
}

/** True once for each click, so that a reload does not send the person to Google again. */
export function takeClick(): boolean {
  const was = clicked;
  clicked = false;
  return was;
}

/** Google said yes. A new wallet needs a while from here. */
export const startOpening = () => setStep("opening");

export function openGoogle(opened: GoogleSession) {
  session = opened;
  clicked = false;
  store(ADDRESS_KEY, opened.address);
  setStep(null);
}

export function closeGoogle(why: string | null) {
  session = null;
  clicked = false;
  problem = why;
  store(ADDRESS_KEY, null);
  setStep(null);
}

/** Ends a sign-in that does not finish. A wallet that is already open stays open. */
export function giveUp(why: string) {
  if (stepNow()) closeGoogle(why);
}

/** The page that holds the session is gone. The next one opens the same wallet again. */
export function pauseGoogle() {
  session = null;
}

/** Privy has no time limit of its own. */
export const inTime = <T>(answer: Promise<T>, ms = PATIENCE_MS): Promise<T> =>
  Promise.race([
    answer,
    pause(ms).then(() => {
      throw new KeepsiesError(NO_ANSWER, null);
    }),
  ]);

async function sessionOf(address: string): Promise<GoogleSession> {
  for (let waited = 0; session?.address !== address; waited += PAUSE_MS) {
    if (waited >= PATIENCE_MS) throw new KeepsiesError(NO_ANSWER, null);
    await pause(PAUSE_MS);
  }
  return session;
}

export const googleSigner = (address: string): Signer => ({ address, signHash: async (hash) => (await sessionOf(address)).sign(hash) });

/** This browser forgets the person, also when Privy does not answer. */
export async function signOutGoogle() {
  await Promise.race([session?.signOut().catch(() => null), pause(LEAVE_MS)]);
  for (const key of Object.keys(localStorage)) if (key.startsWith("privy:")) localStorage.removeItem(key);
  closeGoogle(SIGNED_OUT);
}

export function useGoogle(): { step: Step | null; address: string | null; problem: string | null } {
  const address = useStored(ADDRESS_KEY);
  const step = useSyncExternalStore(subscribe, stepNow, () => null);
  const why = useSyncExternalStore(subscribe, () => problem, () => null);
  return PRIVY_APP_ID ? { step, address, problem: why } : { step: null, address: null, problem: null };
}
