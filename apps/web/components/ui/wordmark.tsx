import { KeepsiesIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-2xl font-semibold tracking-tighter", className)}>
      <KeepsiesIcon className="size-7 shrink-0 text-status-positive" />
      Keepsies
    </span>
  );
}

export function TestTag() {
  return (
    <span className="rounded-full bg-surface-sunken px-2.5 py-1 text-sm whitespace-nowrap text-text-secondary">
      Test money
    </span>
  );
}
