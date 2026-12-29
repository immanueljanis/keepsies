"use client";

import { ShopShell } from "@/components/shop/shop-shell";
import { saveShop, useOpenBill, useShop } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { BillForm } from "./bill-form";
import { OpenBill } from "./open-bill";
import { ShopForm } from "./shop-form";
import { Takings } from "./takings";

export function ShopApp() {
  const ready = useReady();
  const shop = useShop();
  const bill = useOpenBill();
  if (!ready) return <ShopShell>{null}</ShopShell>;
  if (!shop && !bill) {
    return (
      <ShopShell>
        <ShopForm />
      </ShopShell>
    );
  }
  return (
    <ShopShell shop={shop?.name ?? bill?.shop} onChange={bill ? undefined : () => saveShop(null)}>
      <main className="grid flex-1 gap-4 lg:grid-cols-[1.45fr_1fr]">
        {bill ? <OpenBill key={bill.order} bill={bill} /> : shop && <BillForm shop={shop} />}
        <Takings payee={shop?.address ?? bill!.payee} />
      </main>
    </ShopShell>
  );
}
