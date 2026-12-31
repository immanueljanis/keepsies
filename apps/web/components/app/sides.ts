import { House, QrCode, ReceiptText, ScanLine, ShieldCheck, Store, Ticket, Undo2, Wallet } from "lucide-react";

/**
 * Keepsies has two sides, the buyer and the shop. Both use one frame, each with its own pages and a way to the other.
 * The tabs of a phone hold the first three pages, in this order, so the pill keeps its place between the menus.
 */
export const SIDES = {
  buyer: {
    pages: [
      { href: "/home", label: "Home", Icon: House },
      { href: "/scan", label: "Scan", Icon: ScanLine },
      { href: "/keepsies", label: "Keepsies", Icon: Ticket },
      { href: "/repay", label: "Repay", Icon: Undo2 },
      { href: "/protect", label: "Auto-protect", Icon: ShieldCheck },
    ],
    other: { href: "/shop", label: "Switch to shop", Icon: Store },
  },
  shop: {
    pages: [
      { href: "/shop", label: "New bill", Icon: QrCode },
      { href: "/shop/sales", label: "Sales", Icon: ReceiptText },
    ],
    other: { href: "/home", label: "Switch to buyer", Icon: Wallet },
  },
};

export type Side = keyof typeof SIDES;
