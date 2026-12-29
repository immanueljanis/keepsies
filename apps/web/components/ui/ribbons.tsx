import { cn } from "@/lib/utils";

const stop = (at: number, color: string, opacity: number) => <stop offset={at} stopColor={`var(--color-${color})`} stopOpacity={opacity} />;

/** Soft bands on the blue card. */
export function CardRibbons({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 640 724" preserveAspectRatio="xMidYMid slice" className={cn("absolute inset-0 size-full", className)}>
      <defs>
        <linearGradient id="card-top" x1="0" y1="1" x2="1" y2="0">
          {stop(0, "blue", 0)}
          {stop(1, "blue-mid", 0.95)}
        </linearGradient>
        <linearGradient id="card-side" x1="0" y1="1" x2="1" y2="0">
          {stop(0, "blue-deep", 0)}
          {stop(0.6, "blue-mid", 0.85)}
          {stop(1, "blue-light", 0.7)}
        </linearGradient>
      </defs>
      <g stroke="var(--color-blue-light)" strokeWidth="1" strokeOpacity="0.5">
        <path fill="url(#card-top)" d="M480 -10C450 60 390 110 300 135C440 140 580 100 650 30L650 -10Z" />
        <path fill="url(#card-side)" d="M-10 330C220 330 480 250 650 60L650 240C500 350 250 400 -10 385Z" />
      </g>
    </svg>
  );
}
