import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { Protect } from "./protect";

export const metadata: Metadata = { title: "Auto-protect" };

export default function ProtectPage() {
  return (
    <AppFrame>
      <Protect />
    </AppFrame>
  );
}
