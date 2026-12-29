import { useEffect, useState, type RefObject } from "react";

/** "waiting" until the element is first seen, then "on" or "off" as it enters and leaves. */
export function useInView(ref: RefObject<HTMLElement | null>, threshold = 0.25) {
  const [state, setState] = useState<"waiting" | "on" | "off">("waiting");
  useEffect(() => {
    const seen = new IntersectionObserver(
      ([e]) => setState((s) => (e.isIntersecting ? "on" : s === "waiting" ? s : "off")),
      { threshold },
    );
    if (ref.current) seen.observe(ref.current);
    return () => seen.disconnect();
  }, [ref, threshold]);
  return state;
}
