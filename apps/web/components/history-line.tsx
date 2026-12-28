import type { AssetAmount, HistoryItem } from "@keepsies/core/history.ts";
import { dollars, shortAddress, units } from "@keepsies/core/money.ts";
import { transactionLink } from "@/lib/explorer";

const assetText = ({ code, decimals, amount }: AssetAmount) => `${units(BigInt(amount), decimals)} ${code}`;

const nameOf = (shop: string | null, address: string) => (shop ? `${shop} (${shortAddress(address)})` : shortAddress(address));

function textOf({ kind, amount, kept, returned, party, shop, note }: HistoryItem): string {
  const paid = dollars(BigInt(amount));
  const parts = [
    kind === "paid" && `Paid ${paid} to ${nameOf(shop, party!)}.`,
    kind === "received" && `Received ${paid} from ${shortAddress(party!)}.`,
    kind === "cash_out" && `Cash out ${paid}.`,
    kind === "repaid" && amount !== "0" && `Repaid ${paid}.`,
    kept && `Kept ${assetText(kept)}.`,
    returned.length > 0 && `Back: ${returned.map(assetText).join(", ")}.`,
    note && `Note: "${note}".`,
  ];
  return parts.filter(Boolean).join(" ");
}

export function HistoryLine({ item }: { item: HistoryItem }) {
  return (
    <li>
      <time dateTime={item.at}>{new Date(item.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>: {textOf(item)}{" "}
      <a href={transactionLink(item.hash)} target="_blank" rel="noreferrer">
        See the transaction
      </a>
    </li>
  );
}
