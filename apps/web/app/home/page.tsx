import type { Metadata } from "next";
import { AppFrame } from "@/components/app/app-frame";
import { Home } from "./home";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <AppFrame>
      <Home />
    </AppFrame>
  );
}
