"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";
import { Collapse } from "./collapse";

/** A short line, with the longer reason behind the info icon. */
export function Explain({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="text-center text-sm text-text-secondary">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3"
      >
        {label}
        <Info aria-hidden className="size-4" />
      </button>
      <Collapse open={open} id={id}>
        <p className="mx-auto max-w-80 pb-2">{children}</p>
      </Collapse>
    </div>
  );
}
