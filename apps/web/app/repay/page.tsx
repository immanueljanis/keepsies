import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { Repay } from "./repay";

export const metadata: Metadata = { title: "Repay" };

export default function RepayPage() {
  return (
    <AppFrame>
      <Repay />
    </AppFrame>
  );
}
