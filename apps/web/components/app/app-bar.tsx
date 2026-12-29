"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound } from "lucide-react";
import { iconButton } from "@/components/ui/icon-link";
import { TestTag, Wordmark } from "@/components/ui/wordmark";
import { useOwner } from "./owner";
import { SIDES, type Side } from "./sides";
import { TabBar } from "./tab-bar";

const MENU = "account-menu";

/** The top of the app on a tablet. It steps back while a screen shows a dialog. */
export function AppBar({ side }: { side: Side }) {
  const path = usePathname();
  const owner = useOwner(side);
  return (
    <div className="hidden shrink-0 grid-cols-[1fr_auto_1fr] items-center px-4 pt-5 transition duration-300 ease-soft group-has-[[role=dialog]:not([inert])]:pointer-events-none group-has-[[role=dialog]:not([inert])]:opacity-45 group-has-[[role=dialog]:not([inert])]:blur-sm md:grid lg:hidden">
      <Link href={SIDES[side].pages[0].href} aria-label="Keepsies home" className="flex min-h-11 items-center justify-self-start">
        <Wordmark />
      </Link>
      <TabBar active={path} side={side} />
      <div className="flex items-center gap-2.5 justify-self-end">
        <TestTag />
        {owner && (
          <>
            <button type="button" aria-label={`Account of ${owner.name}`} popoverTarget={MENU} className={iconButton}>
              <UserRound aria-hidden />
            </button>
            <div id={MENU} popover="auto" className="inset-auto top-22 right-4 w-56 rounded-3xl bg-surface-overlay p-2 text-text-primary shadow-2xl open:animate-rise">
              {owner.menu({ compact: true })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
