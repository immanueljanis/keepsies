"use client";

import { useState } from "react";
import type { Signer } from "@keepsies/core/chain.ts";
import { TOKENS, UNIT } from "@keepsies/core/config.ts";
import { toNumber } from "@keepsies/core/money.ts";
import { available, lockFor, safety, spendable, valueOf } from "@keepsies/core/position.ts";
import { Account } from "@/components/app/account";
import { HomeHeader, HomeView } from "@/components/app/home-view";
import { Diary } from "@/components/app/diary";
import { Loading } from "@/components/app/loading";
import { TabBar } from "@/components/app/tab-bar";
import { TryPay } from "@/components/app/try-pay";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { WalletGate } from "@/components/wallet-gate";
import { useHistory } from "@/lib/history";
import { assetRows } from "@/lib/screens";
import { requestTestTokens, useAction, useWallet } from "@/lib/session";
import { store, useStored } from "@/lib/store";

const HIDDEN = "keepsies.hide-amounts";
/** Below this many payments the page still has room to fill. */
const FEW = 3;
const TEST_BONDS: string[] = [TOKENS.CETES.contract, TOKENS.TESOURO.contract];

export function Home() {
  return <WalletGate header={<HomeHeader />}>{(signer) => <Overview signer={signer} />}</WalletGate>;
}

function Overview({ signer }: { signer: Signer }) {
  const { wallet, error, refresh } = useWallet(signer.address);
  const { busy, error: failure, run } = useAction();
  const hidden = useStored(HIDDEN) === "yes";
  const history = useHistory(signer);
  const [open, setOpen] = useState(false);
  if (!wallet) {
    const shell = { header: <HomeHeader />, footer: <TabBar active="/home" /> };
    return error ? (
      <Screen {...shell}>
        <Notice title={error} />
      </Screen>
    ) : (
      <Loading {...shell} label="Loading your wallet" />
    );
  }
  const getBonds = () =>
    run("bonds", async () => {
      await requestTestTokens(signer.address, "bonds");
      await refresh();
    });
  const missesBonds = wallet.kept.some(({ contract, free, saved }) => TEST_BONDS.includes(contract) && free + saved === 0n);
  const [asset] = wallet.kept.filter(({ canLock }) => canLock).sort((a, b) => Number(valueOf(b, available(b)) - valueOf(a, available(a))));
  return (
    <HomeView
      assets={assetRows(wallet)}
      spend={toNumber(spendable(wallet))}
      diary={
        <>
          <Diary {...history} />
          {asset && history.loaded && history.items.length < FEW && (
            <TryPay
              code={asset.code}
              total={toNumber(asset.free + asset.saved, asset.decimals)}
              most={toNumber(spendable(wallet))}
              lockOf={(price) => toNumber(lockFor(wallet, asset, BigInt(price) * UNIT), asset.decimals)}
            />
          )}
        </>
      }
      debt={toNumber(wallet.debt)}
      level={safety(wallet).level}
      problem={failure ?? error}
      bonds={missesBonds ? { busy: busy !== null, get: getBonds } : null}
      privacy={{ hidden, toggle: () => store(HIDDEN, hidden ? null : "yes") }}
      account={{ open, toggle: () => setOpen(!open), sheet: <Account address={signer.address} /> }}
    />
  );
}
