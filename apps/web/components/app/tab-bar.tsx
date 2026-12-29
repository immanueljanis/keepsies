import Link from "next/link";
import { cn } from "@/lib/utils";
import { SIDES, type Side } from "./sides";
import { TabPill } from "./tab-pill";

const TABS = 3;

/** Inside a wide screen it hides, because the app bar carries the same tabs. */
export function TabBar({ active, side = "buyer" }: { active: string; side?: Side }) {
  return (
    <nav aria-label="Main" className="relative isolate grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-surface-raised p-1.5 @3xl:hidden">
      {SIDES[side].pages.slice(0, TABS).map(({ href, label, Icon }, i) => (
        <Link
          key={href}
          href={href}
          aria-current={active === href ? "page" : undefined}
          className={cn(
            "relative flex min-h-13 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium whitespace-nowrap transition duration-150",
            active === href ? "text-accent-fg" : "text-text-secondary hover:text-text-primary",
          )}
        >
          {active === href && <TabPill index={i} />}
          <Icon aria-hidden className="size-5 shrink-0" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
