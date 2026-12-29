import { ArrowUpRight, Globe, Store } from "lucide-react";
import { shortAddress } from "@keepsies/core/money.ts";
import { ButtonLink } from "@/components/ui/button";
import { accountLink } from "@/lib/explorer";
import { cn } from "@/lib/utils";

/** Big buttons for the phone sheet, or a small list for the menu in a wide window. */
export function Account({ address, compact = false }: { address: string; compact?: boolean }) {
  const look = {
    variant: "soft",
    block: true,
    className: compact ? "min-h-11 justify-start rounded-2xl bg-transparent px-3 text-sm hover:bg-surface-base [&_svg]:size-4.5" : undefined,
  } as const;
  return (
    <div className={cn("flex flex-col", compact ? "gap-0.5" : "gap-2 text-center")}>
      <div className={compact ? "px-3 pt-2 pb-2.5" : "mb-3"}>
        <p className={cn("text-text-secondary", compact ? "text-sm" : "text-base")}>Your test wallet</p>
        <p className={cn("font-medium tracking-tight", compact ? "mt-0.5 text-base" : "mt-2 text-2xl")}>{shortAddress(address)}</p>
      </div>
      <ButtonLink href="/shop" {...look}>
        <Store aria-hidden />
        Switch to shop
      </ButtonLink>
      <ButtonLink href={accountLink(address)} target="_blank" rel="noreferrer" {...look}>
        <ArrowUpRight aria-hidden />
        See it on Stellar
      </ButtonLink>
      <ButtonLink href="/" {...look}>
        <Globe aria-hidden />
        About Keepsies
      </ButtonLink>
    </div>
  );
}
