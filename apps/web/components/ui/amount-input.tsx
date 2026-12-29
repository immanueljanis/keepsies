import { cn } from "@/lib/utils";

type Props = { id: string; label: string; value: string; onChange: (v: string) => void; className?: string; /** Label at the top and amount at the bottom, when there is room. */ fill?: boolean };

export function AmountInput({ id, label, value, onChange, className, fill }: Props) {
  return (
    <div className={cn("text-center", fill && "@3xl:flex @3xl:flex-1 @3xl:flex-col")}>
      <label htmlFor={id} className="text-base text-text-secondary">
        {label}
      </label>
      <div className={cn("figure figure-lg mt-2 flex items-baseline justify-center", fill && "@3xl:mt-auto", className)}>
        <span aria-hidden className="text-[0.6em] text-text-secondary">$</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          maxLength={8}
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
          className="fit-input h-[1.2em] max-w-[80%] min-w-[0.6em] bg-transparent tracking-[inherit] outline-offset-0 placeholder:text-border-strong"
        />
      </div>
    </div>
  );
}
