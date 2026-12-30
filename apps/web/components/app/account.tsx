import { ArrowUpRight, Globe } from "lucide-react";
import { shortAddress } from "@keepsies/core/money.ts";
import { Button, ButtonLink } from "@/components/ui/button";
import { accountLink } from "@/lib/explorer";
import { cn } from "@/lib/utils";
import { SIDES, type Side } from "./sides";

interface Props {
  side: Side;
  title: string;
  address: string;
  /** Another shop, another wallet, or the way out. */
  step?: { label: string; icon: React.ReactNode; run: () => void };
  compact?: boolean;
  /** Leaves out the way to the other side, where the menu beside it has one. */
  short?: boolean;
}

/** Big buttons for the phone sheet, or a small list for the menu in a wide window. */
export function Account({ side, title, address, step, compact = false, short = false }: Props) {
  const look = {
    variant: "soft",
    block: true,
    className: compact ? "min-h-11 justify-start rounded-2xl bg-transparent px-3 text-sm hover:bg-surface-raised [&_svg]:size-4.5" : "bg-surface-raised",
  } as const;
  const { other } = SIDES[side];
  return (
    <div className={cn("flex flex-col", compact ? "gap-0.5" : "gap-2 text-center")}>
      <div className={compact ? "px-3 pt-2 pb-2.5" : "mb-3"}>
        <p className={cn("truncate text-text-secondary", compact ? "text-sm" : "text-base")}>{title}</p>
        <p className={cn("font-medium tracking-tight", compact ? "mt-0.5 text-base" : "mt-2 text-2xl")}>{shortAddress(address)}</p>
      </div>
      {!short && (
        <ButtonLink href={other.href} {...look}>
          <other.Icon aria-hidden />
          {other.label}
        </ButtonLink>
      )}
      {step && (
        <Button onClick={step.run} {...look}>
          {step.icon}
          {step.label}
        </Button>
      )}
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
