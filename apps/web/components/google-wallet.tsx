"use client";

import { useEffect, useRef } from "react";
import { PrivyProvider, useLoginWithOAuth, usePrivy, type User } from "@privy-io/react-auth";
import { useCreateWallet, useSignRawHash } from "@privy-io/react-auth/extended-chains";
import { messageOf, prepareWallet, type Signer } from "@keepsies/core/chain.ts";
import { toast } from "@/components/ui/toaster";
import { closeGoogle, inTime, openGoogle, pauseGoogle, PRIVY_APP_ID, SIGNED_OUT, startOpening, takeClick, useGoogle } from "@/lib/google";
import { hasTestWallet, sendFirstGift } from "@/lib/session";

const FAILED = "Google sign-in did not finish. Try again.";
const RETURN_KEY = "privy_oauth_code";

const stellarWalletOf = (user: User) =>
  user.linkedAccounts.flatMap((account) => (account.type === "wallet" && account.chainType === "stellar" ? [account.address] : []))[0];

/** Signs in with Google and gives the rest of the app a wallet. It shows nothing. */
export default function GoogleWallet() {
  return (
    <PrivyProvider appId={PRIVY_APP_ID} config={{ loginMethods: ["google"], embeddedWallets: { showWalletUIs: false } }}>
      <Session />
    </PrivyProvider>
  );
}

function Session() {
  const { ready, authenticated, user, logout } = usePrivy();
  const { initOAuth, state } = useLoginWithOAuth();
  const { createWallet } = useCreateWallet();
  const { signRawHash } = useSignRawHash();
  const { address: saved } = useGoogle();
  const returning = useRef(new URLSearchParams(location.search).has(RETURN_KEY));
  const stage = useRef<"waiting" | "making" | "opening" | "closed">("waiting");
  const alive = useRef(false);
  /** Each function of Privy knows only the person and the wallets of its own render, so a signature takes the newest one. */
  const newest = useRef({ signRawHash, logout });
  const isNew = useRef(false);

  const close = (why: string | null) => {
    if (!alive.current || stage.current === "closed") return;
    stage.current = "closed";
    closeGoogle(why);
  };

  const make = async () => {
    startOpening();
    isNew.current = true;
    await inTime(createWallet({ chainType: "stellar" }));
  };

  const open = async (address: string) => {
    const sign: Signer["signHash"] = async (hash) => {
      const { signature } = await inTime(newest.current.signRawHash({ address, chainType: "stellar", hash: `0x${Buffer.from(hash).toString("hex")}` }));
      return Buffer.from(signature.slice(2), "hex");
    };
    if (address !== saved) {
      startOpening();
      await prepareWallet({ address, signHash: sign });
    }
    if (!alive.current) return;
    openGoogle({ address, sign, signOut: () => newest.current.logout() });
    if (isNew.current) void sendFirstGift(address);
    if (!saved && hasTestWallet()) toast("Your test wallet is still here. Sign out to use it again.");
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      pauseGoogle();
    };
  }, []);

  useEffect(() => {
    newest.current = { signRawHash, logout };
    if (!ready || stage.current === "closed") return;
    const address = user ? stellarWalletOf(user) : undefined;
    const failed = (error: unknown) => close(messageOf(error));
    if (state.status === "error") {
      close(FAILED);
    } else if (authenticated && address) {
      if (stage.current === "opening") return;
      stage.current = "opening";
      open(address).catch(failed);
    } else if (authenticated) {
      if (!user || stage.current === "making") return;
      stage.current = "making";
      make().catch(failed);
    } else if (takeClick()) {
      initOAuth({ provider: "google" }).catch(() => close(FAILED));
    } else if (saved) {
      close(SIGNED_OUT);
    } else if (!returning.current && state.status === "initial") {
      close(null);
    }
  });

  return null;
}
