import { cn } from "@/lib/utils";

const TONE = {
  good: "text-status-positive",
  warn: "text-status-warning",
  quiet: "text-text-secondary",
};

export function Status({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return <span className={cn("text-sm font-medium whitespace-nowrap", TONE[tone])}>{children}</span>;
}
