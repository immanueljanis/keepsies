"use client";

import { useShop, useOpenBill } from "@/lib/shop";
import { useReady } from "@/lib/store";
import { BillForm } from "./bill-form";
import { OpenBill } from "./open-bill";
import { ShopForm } from "./shop-form";

export default function ShopPage() {
  const ready = useReady();
  const shop = useShop();
  const bill = useOpenBill();
  return (
    <main>
      <h1>Shop</h1>
      {!ready ? <p>Loading…</p> : bill ? <OpenBill bill={bill} /> : shop ? <BillForm shop={shop} /> : <ShopForm />}
    </main>
  );
}
