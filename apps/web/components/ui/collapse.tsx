import { cn } from "@/lib/utils";

export function Collapse({ open, id, children }: { open: boolean; id?: string; children: React.ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      className={cn(
        "grid transition-[grid-template-rows] duration-300 ease-soft",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          className={cn(
            "transition duration-300 ease-soft",
            open ? "translate-y-0 opacity-100" : "-translate-y-1.5 opacity-0",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
