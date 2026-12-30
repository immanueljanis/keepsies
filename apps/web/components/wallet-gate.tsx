"use client";

import type { ReactNode } from "react";
import { Wallet } from "lucide-react";
import type { Signer } from "@keepsies/core/chain.ts";
import { Loading } from "@/components/app/loading";
import { Button } from "@/components/ui/button";
import { GoogleMark } from "@/components/ui/google-mark";
import { Screen } from "@/components/ui/screen";
import { askGoogle, PRIVY_APP_ID, useGoogle } from "@/lib/google";
import { createTestWallet, useAction, useSigner } from "@/lib/session";
import { useReady } from "@/lib/store";
import { Problem } from "./problem";

interface Props {
  header: ReactNode;
  /** Shown above the wallet step, such as the bill that waits to be paid. */
  intro?: ReactNode;
  /** For the first page of the app, which has no title. */
  centered?: boolean;
  children: (signer: Signer) => ReactNode;
}

export function WalletGate({ header, intro, centered, children }: Props) {
  const ready = useReady();
  const signer = useSigner("buyer");
  const signingIn = useGoogle().step !== null;
  const { busy, error, run } = useAction();
  if (!ready) return <Loading header={header} label="Loading" />;
  if (signer) return children(signer);
  return (
    <Screen
      header={header}
      lead={intro}
      centered={centered}
      footer={
        <>
          {PRIVY_APP_ID && (
            <Button block busy={signingIn && "Signing in with Google"} disabled={busy !== null} onClick={askGoogle}>
              <GoogleMark />
              Continue with Google
            </Button>
          )}
          <Button
            variant={PRIVY_APP_ID ? "secondary" : "primary"}
            block
            busy={busy && "Making your wallet"}
            disabled={signingIn}
            onClick={() => run("wallet", async () => void (await createTestWallet("buyer")))}
          >
            Make a test wallet
          </Button>
        </>
      }
    >
      <section className="well flex flex-1 flex-col items-center justify-center gap-5 rounded-3xl px-6 py-10 text-center @3xl:py-20">
        <span aria-hidden className="flex size-20 items-center justify-center rounded-full bg-surface-raised">
          <Wallet className="size-9" strokeWidth={1.5} />
        </span>
        <h2 className="text-3xl font-medium tracking-tight">First, a wallet</h2>
        <p className="max-w-64 text-base text-text-secondary">Free, with test coins and bonds inside. It holds no real money.</p>
      </section>
      <Problem text={error} />
    </Screen>
  );
}
