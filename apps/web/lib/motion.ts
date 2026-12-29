export const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Frame-rate independent easing towards a target. Higher speed arrives sooner. */
export const damp = (from: number, to: number, speed: number, dt: number) =>
  mix(from, to, 1 - Math.exp(-speed * dt));

/** Rests on each whole step and moves in between, so every beat can be read. */
export function rest(p: number, hold = 0.22) {
  const i = Math.floor(p);
  return i + smooth(clamp((p - i - hold) / (1 - hold * 2)));
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
