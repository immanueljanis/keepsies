"use client";

import type { Signer } from "@keepsies/core/chain.ts";
import { useHistory } from "@/lib/history";
import { useAction } from "@/lib/session";
import { HistoryLine } from "./history-line";
import { Problem } from "./problem";

export function HistoryList({ signer, empty }: { signer: Signer; empty: string }) {
  const { items, loaded, error, more } = useHistory(signer);
  const { busy, run } = useAction();
  return (
    <>
      {!loaded && !error && <p>Loading…</p>}
      {loaded && items.length === 0 && <p>{empty}</p>}
      <ul>
        {items.map((item) => (
          <HistoryLine key={item.id} item={item} />
        ))}
      </ul>
      {more && (
        <button type="button" disabled={busy !== null} onClick={() => run("more", more)}>
          {busy ? "Loading…" : "Show more"}
        </button>
      )}
      <Problem text={error} />
    </>
  );
}
