import { units, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The dollar sign and cents step back so the number reads first. */
export function Usd({ value, className }: { value: number; className?: string }) {
  const [whole, cents] = usd(value).slice(1).split(".");
  return (
    <span className={cn("figure", className)}>
      <span className="sr-only">{usd(value)}</span>
      <span aria-hidden>
        <Small>$</Small>
        {whole}
        <Small>.{cents}</Small>
      </span>
    </span>
  );
}

export function Qty({ value, unit, className }: { value: number; unit: string; className?: string }) {
  return (
    <span className={cn("figure", className)}>
      {units(value)} <Small>{unit}</Small>
    </span>
  );
}

function Small({ children }: { children: React.ReactNode }) {
  return <span className="text-[0.6em] text-text-secondary">{children}</span>;
}
