import { Refusal } from "./errors.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const LIMITS = {
  history: { max: 300, span: MINUTE, reason: "Too many requests." },
  bills: { max: 30, span: MINUTE, reason: "Too many bills at once." },
  tokenRequests: { max: 30, span: MINUTE, reason: "Too many requests." },
  gifts: { max: 3, span: HOUR, reason: "You already got test tokens." },
  giftsToday: { max: 4, span: DAY, reason: "You already got test tokens today." },
  dailyGifts: { max: 8, span: DAY, reason: "The free test tokens for today are gone." },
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
  const [size, name] = ms > HOUR ? [HOUR, "hour"] : ms > MINUTE ? [MINUTE, "minute"] : [1_000, "second"];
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

  function slotOf(name: LimitName, who: string, time: number) {
    const key = `${name} ${who}`;
    const before = used.get(key);
    const slot = before && before.until > time ? before : { count: 0, until: time + LIMITS[name].span };
    used.set(key, slot);
    const wait = slot.until - time;
    if (slot.count >= LIMITS[name].max) {
      throw new Refusal("TOO_MANY_REQUESTS", `${LIMITS[name].reason} Try again in ${waitText(wait)}.`, Math.ceil(wait / 1_000));
    }
    return slot;
  }

  return function take(...asked: [name: LimitName, who: string][]): () => void {
    const time = now();
    sweep(time);
    const slots = asked.map(([name, who]) => slotOf(name, who, time));
    for (const slot of slots) slot.count += 1;
    return () => {
      for (const slot of slots) slot.count -= 1;
    };
  };
}
