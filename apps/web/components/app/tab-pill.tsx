"use client";

import { useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { calm } from "@/lib/motion";

const TIME = 420;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

// Every page mounts its own tab bar, so the last place is remembered outside of them.
let place: number | null = null;
let slide = { from: 0, start: -TIME };

/** The shape behind the active tab. It glides over from the tab you were on. */
export function TabPill({ index, className }: { index: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pill = ref.current!;
    const tab = pill.parentElement!;
    // The other tab bar of this page, hidden at this width.
    if (!tab.offsetWidth) return;
    const now = performance.now();
    if (place !== null && place !== index) slide = { from: place, start: now };
    place = index;
    const gone = now - slide.start;
    if (gone >= TIME || calm()) return;

    const tabs = tab.parentElement!.children;
    const old = tabs[slide.from] as HTMLElement | undefined;
    if (!old) return;
    const timing = { duration: TIME, easing: EASE };
    const moves = [
      pill.animate([{ transform: `translate(${old.offsetLeft - tab.offsetLeft}px, ${old.offsetTop - tab.offsetTop}px)` }, { transform: "none" }], timing),
      tab.animate([{ color: getComputedStyle(old).color }, {}], timing),
      old.animate([{ color: getComputedStyle(tab).color }, {}], timing),
    ];
    // A page that swaps its loading screen mounts the bar again, and the glide goes on where it was.
    for (const move of moves) move.currentTime = gone;
  }, [index]);

  return <span ref={ref} aria-hidden className={cn("absolute inset-0 -z-1 rounded-full bg-accent", className)} />;
}
