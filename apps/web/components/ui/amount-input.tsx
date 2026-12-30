import { cn } from "@/lib/utils";

interface Props {
  id: string;
  label: string;
  /** The whole label for a screen reader, when `unit` finishes it. */
  spoken?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  /** Label at the top and amount at the bottom, when there is room. */
  fill?: boolean;
  symbol?: string;
  maxLength?: number;
  /** Finishes the label, for example a list of currencies. */
  unit?: React.ReactNode;
  note?: React.ReactNode;
}

export function AmountInput({ id, label, spoken, value, onChange, className, fill, symbol = "$", maxLength = 8, unit, note }: Props) {
  return (
    <div className={cn("text-center", fill && "@3xl:flex @3xl:flex-1 @3xl:flex-col")}>
      <div className="flex items-center justify-center gap-2.5">
        <label htmlFor={id} className="text-base text-text-secondary">
          {label}
        </label>
        {unit}
      </div>
      <div className={cn("figure figure-lg mt-2 flex items-baseline justify-center", fill && "@3xl:mt-auto", className)}>
        <span aria-hidden className="text-[0.6em] text-text-secondary">{symbol}</span>
        <input
          id={id}
          aria-label={spoken}
          inputMode="decimal"
          autoComplete="off"
          maxLength={maxLength}
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
          aria-describedby={note ? `${id}-note` : undefined}
          className="fit-input h-[1.2em] max-w-[80%] min-w-[0.6em] bg-transparent tracking-[inherit] outline-offset-0 placeholder:text-border-strong"
        />
      </div>
      {note && (
        <p id={`${id}-note`} aria-live="polite" className="mt-3 text-base text-text-secondary tabular-nums">
          {note}
        </p>
      )}
    </div>
  );
}
