const KEEP_MS = 60_000;
const answers = new Map<string, { until: number; answer: Promise<unknown> }>();

/** Asks the network once a minute for something that is the same for every wallet, such as a price. A failed answer is not kept. */
export function shared<T>(name: string, ask: () => Promise<T>, now = Date.now()): Promise<T> {
  const known = answers.get(name);
  if (known && known.until > now) return known.answer as Promise<T>;
  const answer = ask();
  answers.set(name, { until: now + KEEP_MS, answer });
  answer.catch(() => answers.delete(name));
  return answer;
}
