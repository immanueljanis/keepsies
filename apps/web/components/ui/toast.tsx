import type { Ref } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** A short notice that drops from the top of a screen. The screen itself carries the same news. */
export function Toast({ ref, title, note, className }: { ref?: Ref<HTMLDivElement>; title: string; note: string; className?: string }) {
  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-3 top-3 @3xl:mx-auto @3xl:w-96 z-20 flex items-center gap-3.5 rounded-3xl bg-accent p-3.5 text-accent-fg opacity-0 shadow-2xl",
        className,
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-status-positive">
        <Check className="size-6" strokeWidth={2.6} />
      </span>
      <span className="min-w-0">
        <b className="block truncate text-base font-medium">{title}</b>
        <span className="block truncate text-sm text-accent-fg/75">{note}</span>
      </span>
    </div>
  );
}
