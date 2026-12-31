import { ArrowUpRight, Banknote, Coins, HandCoins, Lock, LockOpen, ShieldCheck, Store, Undo2 } from "lucide-react";
import type { AssetAmount, HistoryItem } from "@keepsies/core/history.ts";
import { shortAddress, toNumber } from "@keepsies/core/money.ts";
import { AssetMark } from "@/components/ui/asset-mark";
import { transactionLink } from "@/lib/explorer";
import { time, units, usd } from "@/lib/format";
import { cn, place } from "@/lib/utils";

const ICONS = { paid: Store, received: HandCoins, cash_out: Banknote, repaid: Undo2, protected: ShieldCheck };
/** Black went out, blue came in or came back. */
const MARK = {
  paid: "bg-accent text-accent-fg",
  cash_out: "bg-accent text-accent-fg",
  repaid: "bg-blue text-accent-fg",
  protected: "bg-blue text-accent-fg",
  received: "bg-blue text-accent-fg",
};
const ROW = "flex min-w-0 flex-1 items-center gap-4 py-3 text-left";
const ARROW = "size-5 text-text-secondary transition duration-200 ease-soft";
const assetText = ({ code, decimals, amount }: AssetAmount) => `${units(toNumber(BigInt(amount), decimals))} ${code}`;

export function titleOf({ kind, amount, party, shop, note }: HistoryItem): string {
  if (kind === "cash_out") return "Cash out";
  if (kind === "repaid") return amount === "0" ? "Unlocked" : "Repaid";
  if (kind === "protected") return "Auto-protect";
  if (kind === "received") return note || "Payment";
  return shop || shortAddress(party!);
}

function detailOf({ kind, kept, returned, sold, party, note }: HistoryItem): string {
  if (kind === "received") return `From ${shortAddress(party!)}`;
  if (sold.length > 0) return `${sold.map(assetText).join(", ")} sold`;
  if (returned.length > 0) return `${returned.map(assetText).join(", ")} back`;
  return kept ? `${assetText(kept)} locked` : (note ?? "");
}

interface Props {
  item: HistoryItem;
  /** The place in line when the page comes in. */
  at: number;
  /** Its asset is still kept, so keeping can be compared with a sale. */
  comparable?: boolean;
  chosen?: boolean;
  /** With something to choose, the row chooses and only the arrow leaves the page. */
  onChoose?: (id: string) => void;
}

export function HistoryRow({ item, at, comparable = false, chosen = false, onChoose }: Props) {
  const link = { href: transactionLink(item.hash), target: "_blank", rel: "noreferrer" };
  return (
    <li
      style={place(at)}
      className={cn(
        "group/row come-in relative -mx-3 flex items-center rounded-3xl px-3 transition-colors duration-200 ease-soft [--row:var(--color-surface-base)] hover:bg-(--row) hover:[--row:var(--color-surface-raised)]",
        chosen && "bg-(--row) [--row:var(--color-surface-raised)]",
      )}
    >
      {onChoose ? (
        <>
          {comparable ? (
            <button type="button" aria-pressed={chosen} onClick={() => onChoose(item.id)} className={ROW}>
              <Line item={item} />
            </button>
          ) : (
            <div className={ROW}>
              <Line item={item} />
            </div>
          )}
          <a {...link} aria-label={`See the transaction, ${titleOf(item)}`} className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:[&_svg]:text-text-primary">
            <ArrowUpRight aria-hidden className={ARROW} />
          </a>
        </>
      ) : (
        <a {...link} className={ROW}>
          <Line item={item} slides />
          <ArrowUpRight
            aria-hidden
            className={cn(ARROW, "absolute right-3 hidden -translate-x-1 opacity-0 group-hover/row:translate-x-0 group-hover/row:opacity-100 @3xl:block")}
          />
        </a>
      )}
    </li>
  );
}

function Line({ item, slides = false }: { item: HistoryItem; slides?: boolean }) {
  const { kind, kept, returned, sold, amount } = item;
  const Icon = ICONS[kind];
  const back = returned.length > 0;
  const asset = returned[0] ?? sold[0] ?? kept;
  const State = back ? LockOpen : sold.length > 0 ? Coins : Lock;
  return (
    <>
      <span aria-hidden className={cn("relative flex size-13 shrink-0 items-center justify-center rounded-full", MARK[kind])}>
        <Icon className="size-5.5" />
        {asset && <AssetMark code={asset.code} className="absolute -right-1 -bottom-1 size-6 ring-3 ring-(--row) transition duration-200 [&_svg]:size-3.5" />}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-lg font-medium tracking-tight">{titleOf(item)}</b>
        <span className={cn("mt-0.5 flex items-center gap-1.5 text-sm", back ? "text-blue" : "text-text-secondary")}>
          {asset && <State aria-hidden className="size-3.5 shrink-0" />}
          <span className="truncate">{detailOf(item)}</span>
        </span>
      </span>
      <span className={cn("text-right", slides && "transition duration-200 ease-soft @3xl:group-hover/row:-translate-x-8")}>
        <b className="block text-xl font-medium tracking-tight tabular-nums">
          {kind === "received" && "+"}
          {amount !== "0" && usd(toNumber(BigInt(amount)))}
        </b>
        <time dateTime={item.at} className="mt-0.5 block text-sm text-text-secondary tabular-nums">
          {time(item.at)}
        </time>
      </span>
    </>
  );
}
