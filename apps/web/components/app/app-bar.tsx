"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound } from "lucide-react";
import { iconButton } from "@/components/ui/icon-link";
import { TestTag, Wordmark } from "@/components/ui/wordmark";
import { useSigner } from "@/lib/session";
import { useReady } from "@/lib/store";
import { Account } from "./account";
import { TabBar } from "./tab-bar";

const MENU = "account-menu";

/** The top of the app on a tablet. It steps back while a screen shows a dialog. */
export function AppBar() {
  const path = usePathname();
  const ready = useReady();
  const signer = useSigner("buyer");
  return (
    <div className="hidden shrink-0 grid-cols-[1fr_auto_1fr] items-center px-4 pt-5 transition duration-300 ease-soft group-has-[[role=dialog]:not([inert])]:pointer-events-none group-has-[[role=dialog]:not([inert])]:opacity-45 group-has-[[role=dialog]:not([inert])]:blur-sm md:grid lg:hidden">
      <div className="flex items-center gap-2.5">
        <Link href="/home" aria-label="Keepsies home" className="flex min-h-11 items-center">
          <Wordmark />
        </Link>
        <TestTag />
      </div>
      <div className="w-76">
        <TabBar active={path} />
      </div>
      {ready && signer && (
        <>
          <button type="button" aria-label="Account" popoverTarget={MENU} className={`${iconButton} justify-self-end`}>
            <UserRound aria-hidden />
          </button>
          <div id={MENU} popover="auto" className="inset-auto top-22 right-4 w-56 rounded-3xl bg-surface-overlay p-2 shadow-2xl open:animate-rise">
            <Account address={signer.address} compact />
          </div>
        </>
      )}
    </div>
  );
}
