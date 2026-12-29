import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { Scan } from "./scan";

export const metadata: Metadata = { title: "Scan to pay" };

export default function ScanPage() {
  return (
    <AppFrame>
      <Scan />
    </AppFrame>
  );
}
