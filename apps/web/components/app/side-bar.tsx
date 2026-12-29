"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsUpDown } from "lucide-react";
import { TestTag, Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/utils";
import { useOwner } from "./owner";
import { SIDES, type Side } from "./sides";
import { TabPill } from "./tab-pill";

const MENU = "side-account-menu";
const ROW = "relative flex min-h-12 w-full items-center gap-3 rounded-full px-4 text-base transition duration-150 [&_svg]:size-5 [&_svg]:shrink-0";

/** The menu of a wide window: the pages of this side, the way to the other side, and the account. It steps back while a screen shows a dialog. */
export function SideBar({ side }: { side: Side }) {
  const path = usePathname();
  const owner = useOwner(side);
  const { pages, other } = SIDES[side];
  return (
    <aside className="hidden w-(--menu) shrink-0 py-3 pl-3 transition duration-300 ease-soft group-has-[[role=dialog]:not([inert])]:pointer-events-none group-has-[[role=dialog]:not([inert])]:opacity-45 group-has-[[role=dialog]:not([inert])]:blur-sm lg:flex">
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto rounded-4xl bg-surface-raised p-3">
        <Link href={pages[0].href} aria-label="Keepsies home" className="flex min-h-14 shrink-0 items-center px-3">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="relative isolate mt-5 flex flex-col gap-1">
          {pages.map(({ href, label, Icon }, i) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={cn(ROW, path === href ? "font-medium text-text-primary" : "text-text-secondary hover:text-text-primary")}
            >
              {path === href && <TabPill index={i} className="bg-surface-base" />}
              <Icon aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1 pt-6">
          <Link href={other.href} className={cn(ROW, "text-text-secondary hover:text-text-primary")}>
            <other.Icon aria-hidden />
            {other.label}
          </Link>
          {owner ? (
            <>
              <button
                type="button"
                aria-label={`Account of ${owner.name}`}
                popoverTarget={MENU}
                className="flex min-h-16 w-full items-center gap-3 rounded-3xl bg-surface-base py-2.5 pr-3.5 pl-4 text-left transition duration-150 hover:bg-surface-base/60"
              >
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-base font-medium">{owner.name}</b>
                  <span className="block text-sm text-text-secondary">Test money</span>
                </span>
                <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-text-secondary" />
              </button>
              <div id={MENU} popover="auto" className="inset-auto bottom-26 left-6 w-52 rounded-3xl bg-surface-overlay p-2 text-text-primary shadow-2xl open:animate-rise">
                {owner.menu({ compact: true, short: true })}
              </div>
            </>
          ) : (
            <span className="px-3 py-2"><TestTag /></span>
          )}
        </div>
      </div>
    </aside>
  );
}
