"use client";

import { ShopShell } from "@/components/shop/shop-shell";
import { useOpenBill, useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { BillForm } from "./bill-form";
import { OpenBill } from "./open-bill";
import { ShopForm } from "./shop-form";
import { Takings } from "./takings";

export function ShopApp() {
  const ready = useReady();
  const shop = useShop();
  const bill = useOpenBill();
  if (!ready) return <ShopShell lead={<div aria-hidden className="well h-110 shrink-0 animate-pulse rounded-4xl" />} />;
  if (!shop && !bill) {
    return (
      <ShopShell>
        <ShopForm />
      </ShopShell>
    );
  }
  return (
    <ShopShell lead={bill ? <OpenBill key={bill.order} bill={bill} /> : shop && <BillForm shop={shop} />}>
      <Takings name={shop?.name ?? bill!.shop} payee={shop?.address ?? bill!.payee} />
    </ShopShell>
  );
}
