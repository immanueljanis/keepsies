import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { CashOut } from "./cash-out";

export const metadata: Metadata = { title: "Cash out" };

export default function CashOutPage() {
  return (
    <AppFrame>
      <CashOut />
    </AppFrame>
  );
}
