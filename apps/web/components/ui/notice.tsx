import { TriangleAlert } from "lucide-react";

export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div role="alert" className="flex animate-rise items-center gap-3 rounded-3xl bg-surface-raised p-3 pr-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-status-warning text-accent-fg">
        <TriangleAlert aria-hidden className="size-5" />
      </span>
      <p className="min-w-0 flex-1 text-base font-medium">{title}</p>
      {children}
    </div>
  );
}
