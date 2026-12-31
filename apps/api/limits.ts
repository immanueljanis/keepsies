import { Refusal } from "./errors.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const LIMITS = {
  history: { max: 300, span: MINUTE, reason: "Too many requests." },
  rates: { max: 60, span: MINUTE, reason: "Too many requests." },
  bills: { max: 30, span: MINUTE, reason: "Too many bills at once." },
  tokenRequests: { max: 30, span: MINUTE, reason: "Too many requests." },
  gifts: { max: 3, span: HOUR, reason: "You already got test tokens." },
  protections: { max: 10, span: HOUR, reason: "You already turned Auto-protect on 10 times this hour." },
  sales: { max: 5, span: HOUR, reason: "You already asked to sell 5 times this hour." },
};

type LimitName = keyof typeof LIMITS;
export type Reserve = () => () => void;

export async function within<T>(reserve: Reserve, run: () => Promise<T>): Promise<T> {
  const giveBack = reserve();
  try {
    return await run();
  } catch (error) {
    giveBack();
    throw error;
  }
}

function waitText(ms: number): string {
  const [size, name] = ms > MINUTE ? [MINUTE, "minute"] : [1_000, "second"];
  const count = Math.ceil(ms / size);
  return `${count} ${name}${count === 1 ? "" : "s"}`;
}

export function createLimits(now: () => number = Date.now) {
  const used = new Map<string, { count: number; until: number }>();
  let sweepAt = 0;

  function sweep(time: number) {
    if (time < sweepAt) return;
    sweepAt = time + MINUTE;
    for (const [key, { until }] of used) if (until <= time) used.delete(key);
  }

  return function take(name: LimitName, who: string): () => void {
    const time = now();
    sweep(time);
    const key = `${name} ${who}`;
    const before = used.get(key);
    const slot = before && before.until > time ? before : { count: 0, until: time + LIMITS[name].span };
    used.set(key, slot);
    const wait = slot.until - time;
    if (slot.count >= LIMITS[name].max) {
      throw new Refusal("TOO_MANY_REQUESTS", `${LIMITS[name].reason} Try again in ${waitText(wait)}.`, Math.ceil(wait / 1_000));
    }
    slot.count += 1;
    return () => {
      slot.count -= 1;
    };
  };
}
