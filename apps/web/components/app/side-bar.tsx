"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronUp } from "lucide-react";
import { shortAddress } from "@keepsies/core/money.ts";
import { TestTag, Wordmark } from "@/components/ui/wordmark";
import { useSigner } from "@/lib/session";
import { useReady } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Account } from "./account";
import { TabPill } from "./tab-pill";

const MENU = "side-account-menu";
// The first three follow the order of the tab bar, so the pill keeps its place between the two.
const PAGES = [
  { href: "/home", label: "Home" },
  { href: "/scan", label: "Scan" },
  { href: "/keepsies", label: "Keepsies" },
  { href: "/repay", label: "Repay" },
  { href: "/shop", label: "My shop" },
];

/** The menu of a wide window. It steps back while a screen shows a dialog. */
export function SideBar() {
  const path = usePathname();
  const signer = useSigner("buyer");
  const ready = useReady();
  return (
    <aside className="hidden w-(--menu) shrink-0 flex-col p-5 pt-9 transition duration-300 ease-soft group-has-[[role=dialog]:not([inert])]:pointer-events-none group-has-[[role=dialog]:not([inert])]:opacity-45 group-has-[[role=dialog]:not([inert])]:blur-sm lg:flex">
      <Link href="/home" aria-label="Keepsies home" className="flex min-h-11 items-center px-4">
        <Wordmark />
      </Link>
      <nav aria-label="Main" className="relative isolate mt-7 flex flex-col items-start gap-1">
        {PAGES.map(({ href, label }, i) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 w-full items-center rounded-full px-4 text-lg transition duration-150",
              path === href ? "font-medium text-text-primary" : "text-text-secondary hover:text-text-primary",
            )}
          >
            {path === href && <TabPill index={i} className="bg-surface-raised" />}
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto flex flex-col items-start gap-2">
        <span className="px-3"><TestTag /></span>
        {ready && signer && (
          <>
            <button
              type="button"
              aria-label="Account"
              popoverTarget={MENU}
              className="flex min-h-11 w-full items-center justify-between rounded-full px-4 text-base text-text-secondary transition duration-150 hover:text-text-primary"
            >
              {shortAddress(signer.address)}
              <ChevronUp aria-hidden className="size-4" />
            </button>
            <div id={MENU} popover="auto" className="inset-auto bottom-20 left-5 w-56 rounded-3xl bg-surface-overlay p-2 text-text-primary shadow-2xl open:animate-rise">
              <Account address={signer.address} compact />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
