import Image from "next/image";
import { StellarIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * The assets with a picture in `public/assets`. The bonds (Etherfuse), EURC (Circle) and PYUSD (Paxos) use the logo that
 * their issuer publishes in its stellar.toml. BTC and ETH come from the free set `spothq/cryptocurrency-icons` (CC0).
 */
const LOGOS = new Set(["CETES", "TESOURO", "USTRY", "EURC", "PYUSD", "BTC", "ETH"]);

export function AssetMark({ code, className }: { code: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-base font-medium text-accent-fg",
        className,
      )}
    >
      {code === "XLM" ? (
        <StellarIcon className="size-[55%]" />
      ) : LOGOS.has(code) ? (
        <Image src={`/assets/${code.toLowerCase()}.png`} alt="" width={88} height={88} loading="eager" unoptimized className="size-full object-cover" />
      ) : (
        code[0]
      )}
    </span>
  );
}
