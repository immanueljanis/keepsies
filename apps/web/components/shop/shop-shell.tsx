"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { AppFrame } from "@/components/app/app-frame";
import { HomeHeader } from "@/components/app/home-view";
import { useOwner } from "@/components/app/owner";
import { TabBar } from "@/components/app/tab-bar";
import { Screen } from "@/components/ui/screen";

export const PANEL = "flex min-w-0 shrink-0 flex-col rounded-4xl p-5 @3xl:p-8";

/** The shop's side of the app, in the same frame as the buyer's. `lead` is the counter, `children` is what the shop has taken. */
export function ShopShell({ lead, children }: { lead?: React.ReactNode; children?: React.ReactNode }) {
  const path = usePathname();
  const owner = useOwner("shop");
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen(!open);
  return (
    <AppFrame side="shop">
      <Screen
        wide
        header={<HomeHeader onAccount={owner ? toggle : undefined} />}
        footer={<TabBar active={path} side="shop" />}
        lead={lead}
        centered={!lead}
        open={open && !!owner}
        onClose={toggle}
        sheetLabel="Account"
        sheet={owner?.menu()}
      >
        {children}
      </Screen>
    </AppFrame>
  );
}
