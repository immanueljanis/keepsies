import { cn } from "@/lib/utils";

/** Where you are in a flow. `at` is the step you are on, or the count once all are done. */
export function Steps({ names, at }: { names: string[]; at: number }) {
  return (
    <ol aria-label="Steps" className="flex gap-2">
      {names.map((name, i) => (
        <li key={name} aria-current={i === at ? "step" : undefined} className="flex-1">
          <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-text-primary/10">
            <span className={cn("block h-full origin-left rounded-full bg-blue transition-transform duration-500 ease-soft", i > at && "scale-x-0")} />
          </span>
          <span className={cn("mt-2 block text-sm", i === at ? "font-medium" : "text-text-secondary")}>
            {name}
            {i < at && <span className="sr-only">, done</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
