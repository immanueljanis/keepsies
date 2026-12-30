"use client";

import type { HistoryItem } from "@keepsies/core/history.ts";
import { HistoryRow } from "@/components/history-row";
import { Button } from "@/components/ui/button";
import { dayName } from "@/lib/format";
import type { useHistory } from "@/lib/history";
import { useAction } from "@/lib/session";

interface Props {
  items: HistoryItem[];
  more?: ReturnType<typeof useHistory>["more"];
  /** Sits at the end of the first day's title. */
  action?: React.ReactNode;
  /** The lines that can be chosen. */
  comparable?: HistoryItem[];
  chosen?: string;
  /** Leave out where there is nothing to compare, such as a shop's sales. */
  onChoose?: (id: string) => void;
}

/** Everything that happened, day by day. */
export function HistoryList({ items, more, action, comparable, chosen, onChoose }: Props) {
  const { busy, run } = useAction();
  const days = [...new Set(items.map(({ at }) => dayName(at)))];
  return (
    <div className="flex flex-col gap-7">
      {days.map((day, i) => (
        <section key={day}>
          <div className="come-in flex min-h-11 items-center justify-between">
            <h2 className="text-2xl font-medium tracking-tighter">{day}</h2>
            {i === 0 && action}
          </div>
          <ul className="mt-1.5">
            {items.map(
              (item, at) =>
                dayName(item.at) === day && (
                  <HistoryRow key={item.id} item={item} at={Math.min(1 + at, 8)} comparable={comparable?.includes(item)} chosen={chosen === item.id} onChoose={onChoose} />
                ),
            )}
          </ul>
        </section>
      ))}
      {more && (
        <Button variant="secondary" size="sm" className="shrink-0" busy={busy && "Loading"} onClick={() => run("more", more)}>
          Show more
        </Button>
      )}
    </div>
  );
}
