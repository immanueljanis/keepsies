import { cn } from "@/lib/utils";

export type Row = { label: string; value: React.ReactNode; good?: boolean };

export function Rows({ rows, lines = true }: { rows: Row[]; lines?: boolean }) {
  return (
    <dl className={cn("px-4 text-base", lines ? "divide-y divide-border-default" : "py-2")}>
      {rows.map((r) => (
        <div key={r.label} className={cn("flex justify-between gap-4", lines ? "py-3.5" : "py-2")}>
          <dt className="text-text-secondary">{r.label}</dt>
          <dd className={cn("text-right font-medium", r.good && "text-status-positive")}>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
