import { useEffect, useRef, type RefObject } from "react";

/** Runs on every frame while the element is near the screen, and never otherwise. */
export function useVisibleFrame(ref: RefObject<HTMLElement | null>, run: (box: DOMRect, dt: number) => void) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let id = 0;
    let last = 0;
    const tick = (now: number) => {
      latest.current(el.getBoundingClientRect(), Math.min(0.05, (now - last) / 1000 || 0.016));
      last = now;
      id = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(
      ([entry]) => {
        cancelAnimationFrame(id);
        if (entry.isIntersecting) id = requestAnimationFrame(tick);
      },
      { rootMargin: "10%" },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(id);
    };
  }, [ref]);
}
