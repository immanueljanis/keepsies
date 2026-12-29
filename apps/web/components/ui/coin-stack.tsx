import { ASSET_NAMES } from "@/lib/screens";
import { cn } from "@/lib/utils";
import { AssetMark } from "./asset-mark";

/** Every coin that Keepsies takes, in one overlapping row. The ring takes the color of the page behind it. */
export function CoinStack({ className }: { className?: string }) {
  return (
    <span role="img" aria-label={Object.keys(ASSET_NAMES).join(", ")} className={cn("flex shrink-0 -space-x-2 *:ring-2 *:ring-surface-base", className)}>
      {Object.keys(ASSET_NAMES).map((code) => (
        <AssetMark key={code} code={code} className="size-8" />
      ))}
    </span>
  );
}
