"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useReady } from "@/lib/store";

const GoogleLogin = dynamic(() => import("./google-login"), { ssr: false });

/**
 * Keeps the sign-in alive from page to page. The landing page has no wallet, so it does not load any of this.
 * The path counts only in the browser: when the host renders the landing page again, it calls it "/index".
 */
export function GoogleGate() {
  const ready = useReady();
  const landing = usePathname() === "/";
  return process.env.NEXT_PUBLIC_PRIVY_APP_ID && ready && !landing ? <GoogleLogin /> : null;
}
