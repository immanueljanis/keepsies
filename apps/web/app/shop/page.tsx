import type { Metadata } from "next";
import { ShopApp } from "./shop-app";

export const metadata: Metadata = { title: "Shop" };

export default function ShopPage() {
  return <ShopApp />;
}
