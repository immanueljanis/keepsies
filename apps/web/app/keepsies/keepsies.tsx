"use client";

import { useState } from "react";
import { Ticket } from "lucide-react";
import type { Signer } from "@keepsies/core/chain.ts";
import { stillKept } from "@keepsies/core/history.ts";
import { TabBar } from "@/components/app/tab-bar";
import { TopBar } from "@/components/app/top-bar";
import { HistoryList } from "@/components/history-list";
import { Problem } from "@/components/problem";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { WalletGate } from "@/components/wallet-gate";
import { useHistory } from "@/lib/history";
import { useWallet } from "@/lib/session";
import { WhatIf } from "./what-if";

const header = <TopBar title="Your Keepsies" back={null} />;

export function Keepsies() {
  return <WalletGate header={header}>{(signer) => <History signer={signer} />}</WalletGate>;
}

function History({ signer }: { signer: Signer }) {
  const history = useHistory(signer);
  const { wallet } = useWallet(signer.address);
  const [id, setId] = useState<string | null>(null);
  const { items, loaded, error } = history;
  const comparable = stillKept(items);
  const shown = comparable.find((item) => item.id === id) ?? comparable[0];

  return (
    <Screen
      header={header}
      footer={<TabBar active="/keepsies" />}
      lead={shown?.kept && wallet && <WhatIf key={shown.id} item={shown} kept={shown.kept} interest={wallet.interest} />}
    >
      {loaded ? <Problem text={error} /> : error && <Notice title={error} />}
      {loaded && items.length === 0 && (
        <section className="well flex flex-col items-center gap-5 rounded-3xl px-4 py-12">
          <Ticket aria-hidden className="size-10" strokeWidth={1.3} />
          <p className="text-lg font-medium">Nothing here yet</p>
          <ButtonLink href="/scan" size="md">
            Scan to pay
          </ButtonLink>
        </section>
      )}
      {!loaded && !error && <div role="status" aria-label="Loading" className="well h-60 animate-pulse rounded-3xl" />}
      {items.length > 0 && <HistoryList items={items} more={history.more} comparable={comparable} chosen={shown?.id} onChoose={setId} />}
    </Screen>
  );
}
