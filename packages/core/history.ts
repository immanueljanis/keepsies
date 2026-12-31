import { Keypair, hash } from "@stellar/stellar-sdk";
import { isAddress } from "./bill.ts";
import type { Signer } from "./chain.ts";

const PROOF_MS = 5 * 60_000;

export interface AssetAmount {
  code: string;
  decimals: number;
  amount: string;
}
export interface HistoryItem {
  id: string;
  hash: string;
  at: string;
  /** `protected` is a repayment by Auto-protect. */
  kind: "paid" | "received" | "cash_out" | "repaid" | "protected";
  amount: string;
  kept: (AssetAmount & { price: string }) | null;
  returned: AssetAmount[];
  sold: AssetAmount[];
  party: string | null;
  shop: string | null;
  note: string | null;
}
export interface HistoryPage {
  items: HistoryItem[];
  next: string | null;
}

/** The payments whose asset is still kept. A later sale of the same asset ends that for all payments before it. */
export function stillKept(items: HistoryItem[]): HistoryItem[] {
  const gone = new Set<string>();
  return items.filter(({ kept, sold }) => {
    for (const { code } of sold) gone.add(code);
    return kept !== null && !gone.has(kept.code);
  });
}

const proofHash = (address: string, at: string) => hash(Buffer.from(`Read the Keepsies history of ${address} at ${at}`));

export async function signIn(signer: Signer, now = Date.now()): Promise<string> {
  const signature = await signer.signHash(proofHash(signer.address, String(now)));
  return `Keepsies ${signer.address}.${now}.${Buffer.from(signature).toString("hex")}`;
}

export function signedInAs(header: string | undefined, now = Date.now()): string | null {
  const [, address, at, signature] = header?.match(/^Keepsies (G[A-Z2-7]{55})\.(\d{13})\.([0-9a-f]{128})$/) ?? [];
  if (!address || !isAddress(address) || Math.abs(now - Number(at)) > PROOF_MS) return null;
  return Keypair.fromPublicKey(address).verify(proofHash(address, at), Buffer.from(signature, "hex")) ? address : null;
}

export function joinHistory(now: HistoryPage, page: HistoryPage, before?: string): HistoryPage {
  if (before) return before === now.next ? { items: [...now.items, ...page.items], next: page.next } : now;
  const known = new Set(page.items.map(({ id }) => id));
  const older = now.items.filter(({ id }) => !known.has(id));
  const touches = page.next === null || older.length < now.items.length;
  return touches ? { items: [...page.items, ...older], next: now.next } : page;
}
