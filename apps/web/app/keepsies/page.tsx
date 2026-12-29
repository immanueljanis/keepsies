import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { Keepsies } from "./keepsies";

export const metadata: Metadata = { title: "Your Keepsies" };

export default function KeepsiesPage() {
  return (
    <AppFrame>
      <Keepsies />
    </AppFrame>
  );
}
