import Link from "next/link";
import { House, ScanLine, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { TabPill } from "./tab-pill";

const TABS = [
  { href: "/home", label: "Home", Icon: House },
  { href: "/scan", label: "Scan", Icon: ScanLine },
  { href: "/keepsies", label: "Keepsies", Icon: Ticket },
];

/** Inside a wide screen it hides, because the app bar carries the same tabs. */
export function TabBar({ active }: { active: string }) {
  return (
    <nav aria-label="Main" className="relative isolate grid grid-cols-3 gap-1 rounded-full bg-surface-raised p-1.5 @3xl:hidden">
      {TABS.map(({ href, label, Icon }, i) => (
        <Link
          key={href}
          href={href}
          aria-current={active === href ? "page" : undefined}
          className={cn(
            "relative flex min-h-13 items-center justify-center gap-2 rounded-full text-sm font-medium transition duration-150",
            active === href ? "text-accent-fg" : "text-text-secondary hover:text-text-primary",
          )}
        >
          {active === href && <TabPill index={i} />}
          <Icon aria-hidden className="size-5" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
