import { cn } from "@/lib/utils";

interface Props extends React.ComponentProps<"input"> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  /** The grey fill suits white panels, the white one suits grey pages. */
  fill?: "base" | "raised";
  /** A small button at the end of the field. */
  action?: React.ReactNode;
}

export function TextField({ id, label, hint, error, fill = "base", action, className, ...props }: Props) {
  const help = error ?? hint;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="px-1 text-base text-text-secondary">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={id}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={help ? `${id}-help` : undefined}
          className={cn("min-h-15 w-full rounded-full px-5 text-base", fill === "base" ? "bg-surface-base" : "bg-surface-raised", action && "pr-26", className)}
          {...props}
        />
        {action && <div className="absolute inset-y-0 right-2 flex items-center">{action}</div>}
      </div>
      {help && (
        <p id={`${id}-help`} role={error ? "alert" : undefined} className={cn("px-1 text-sm", error ? "text-status-negative" : "text-text-secondary")}>
          {help}
        </p>
      )}
    </div>
  );
}
