"use client";

import { useRef } from "react";
import { useVisibleFrame } from "@/lib/use-visible-frame";
import { calm, clamp } from "@/lib/motion";

const WORDS =
  "Coffee costs $5. Don't sell your XLM. Lock it, pay, and get it back later.".split(" ");
/** Words that stay blue once lit. */
const KEY = new Set(["Don't", "sell"]);
const FRONT = 4;

/** Holds the page still while the words light up, then lets it move on. */
export function LitText() {
  const track = useRef<HTMLElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const bar = useRef<HTMLElement>(null);
  useVisibleFrame(track, (box) => {
    // The last stretch of the track is a pause on the finished sentence.
    const p = calm() ? 1 : clamp((-box.top + innerHeight * 0.25) / ((box.height - innerHeight) * 0.86 + innerHeight * 0.25));
    const front = p * (WORDS.length + FRONT);
    [...text.current!.children].forEach((el, i) => {
      const age = front - i;
      const state = age >= FRONT ? "on" : age > 0 ? "front" : "off";
      if ((el as HTMLElement).dataset.lit !== state) (el as HTMLElement).dataset.lit = state;
    });
    bar.current!.style.transform = `scaleX(${p})`;
  });
  return (
    <section ref={track} className="relative h-[220svh]">
      <div className="sticky top-0 mx-auto flex h-svh max-w-7xl flex-col items-center justify-center px-5 sm:px-8">
        <p ref={text} className="lit-text text-center text-balance">
          {WORDS.map((word, i) => (
            <span key={i} data-key={KEY.has(word) || undefined}>
              {word}{" "}
            </span>
          ))}
        </p>
        <span aria-hidden className="mt-12 block h-1 w-44 overflow-hidden rounded-full bg-surface-sunken">
          <i ref={bar} className="block size-full origin-left rounded-full bg-blue" />
        </span>
      </div>
    </section>
  );
}
