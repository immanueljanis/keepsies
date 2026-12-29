import Image from "next/image";
import { StellarIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Published by the issuer, Etherfuse, in the stellar.toml of etherfuse.com. */
const LOGOS: Record<string, string> = { CETES: "/assets/cetes.png", TESOURO: "/assets/tesouro.png" };

/** The sign of an asset without a published logo. */
const SIGNS: Record<string, string> = { BTC: "₿", ETH: "Ξ", EURC: "€", PYUSD: "P", USTRY: "US" };

export function AssetMark({ code, className }: { code: string; className?: string }) {
  const logo = LOGOS[code];
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-base font-medium text-accent-fg",
        className,
      )}
    >
      {code === "XLM" ? (
        <StellarIcon className="size-6" />
      ) : logo ? (
        <Image src={logo} alt="" width={88} height={88} loading="eager" unoptimized className="size-full object-cover" />
      ) : (
        (SIGNS[code] ?? code[0])
      )}
    </span>
  );
}
