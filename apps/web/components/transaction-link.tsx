import { ArrowUpRight } from "lucide-react";
import { transactionLink } from "@/lib/explorer";
import { cn } from "@/lib/utils";

export function TransactionLink({ hash, className }: { hash: string; className?: string }) {
  return (
    <a
      href={transactionLink(hash)}
      target="_blank"
      rel="noreferrer"
      className={cn("inline-flex min-h-11 items-center gap-1 text-sm font-medium text-text-secondary hover:text-text-primary", className)}
    >
      See the transaction
      <ArrowUpRight aria-hidden className="size-4" />
    </a>
  );
}
