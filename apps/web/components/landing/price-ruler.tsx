"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Pixels between two ticks. One tick is one cent. */
const GAP = 22;
/** A press that moves less than this is a tap on a tick. */
const TAP = 5;

interface Props {
  id: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}

const cents = (value: number) => Math.round(value * 100);

/** The needle stays put and the ruler slides under it. */
export function PriceRuler({ id, min, max, value, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; at: number; moved: boolean } | null>(null);
  /** Exact spot under the finger while dragging, in cents. */
  const [held, setHeld] = useState<number | null>(null);
  const first = cents(min);
  const last = cents(max);
  const at = held ?? cents(value);

  const limit = (spot: number) => Math.min(last, Math.max(first, spot));
  const pick = (spot: number) => onChange(Math.round(limit(spot)) / 100);

  const drop = () => {
    press.current = null;
    setHeld(null);
  };

  return (
    <div
      ref={box}
      onPointerDown={(e) => {
        if (e.button) return;
        press.current = { x: e.clientX, at: cents(value), moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const start = press.current;
        if (!start) return;
        const far = e.clientX - start.x;
        if (Math.abs(far) > TAP) start.moved = true;
        if (!start.moved) return;
        const spot = limit(start.at - far / GAP);
        setHeld(spot);
        pick(spot);
      }}
      onPointerUp={(e) => {
        const start = press.current;
        if (start && !start.moved) {
          const { left, width } = box.current!.getBoundingClientRect();
          pick(start.at + (e.clientX - left - width / 2) / GAP);
        }
        drop();
      }}
      onPointerCancel={drop}
      className="relative h-28 w-full max-w-md cursor-grab touch-pan-y rounded-lg outline-offset-4 outline-blue select-none active:cursor-grabbing has-focus-visible:outline-2"
    >
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={value}
        aria-valuetext={`$${value.toFixed(2)}`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sr-only"
      />
      <div aria-hidden className="ruler-fade absolute inset-0 overflow-hidden">
        <div
          className={cn("absolute inset-y-0 left-1/2", held === null && "transition-transform duration-300 ease-out motion-reduce:transition-none")}
          style={{ transform: `translate3d(${(first - at) * GAP}px, 0, 0)` }}
        >
          {Array.from({ length: last - first + 1 }, (_, i) => {
            const cent = first + i;
            const long = cent % 5 === 0;
            return (
              <span key={cent} className="absolute inset-y-0 w-0" style={{ left: i * GAP }}>
                <span className={cn("absolute bottom-9 -left-px w-0.5 rounded-full", long ? "h-12 bg-text-primary" : "h-7 bg-text-secondary/50")} />
                {long && (
                  <span className="figure absolute bottom-0 left-0 -translate-x-1/2 text-sm text-text-secondary">${(cent / 100).toFixed(2)}</span>
                )}
              </span>
            );
          })}
        </div>
      </div>
      <span aria-hidden className="absolute bottom-9 left-1/2 h-17 w-1 -translate-x-1/2 rounded-full bg-blue" />
      <span aria-hidden className="absolute top-0 left-1/2 size-3.5 -translate-x-1/2 rounded-full bg-blue" />
    </div>
  );
}
