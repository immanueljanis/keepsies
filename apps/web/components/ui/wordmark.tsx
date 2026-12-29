import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("text-2xl font-semibold tracking-tighter", className)}>Keepsies</span>;
}

export function TestTag() {
  return (
    <span className="rounded-full bg-surface-sunken px-2.5 py-1 text-sm whitespace-nowrap text-text-secondary">
      Test money
    </span>
  );
}
