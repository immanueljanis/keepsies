import Link from "next/link";
import type { HistoryItem } from "@keepsies/core/history.ts";
import { HistoryList } from "@/components/history-list";

const LATEST = 6;

interface Props {
  items: HistoryItem[];
  loaded: boolean;
  error: string | null;
}

/** What happened lately. */
export function Diary({ items, loaded, error }: Props) {
  if (!loaded) {
    return error ? (
      <p className="text-base text-text-secondary">{error}</p>
    ) : (
      <div role="status" aria-label="Loading your history" className="h-60 shrink-0 animate-pulse rounded-3xl bg-surface-raised" />
    );
  }
  if (items.length === 0) return null;
  const seeAll = items.length > LATEST && (
    <Link href="/keepsies" className="flex min-h-11 items-center text-base font-medium text-blue">
      See all
    </Link>
  );
  return (
    <div className="pt-3 @3xl:pt-5">
      <HistoryList items={items.slice(0, LATEST)} action={seeAll} />
    </div>
  );
}
