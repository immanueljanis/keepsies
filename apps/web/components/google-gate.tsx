"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

const GoogleLogin = dynamic(() => import("./google-login"), { ssr: false });

/** Keeps the sign-in alive from page to page. The landing page has no wallet, so it does not load any of this. */
export function GoogleGate() {
  const landing = usePathname() === "/";
  return process.env.NEXT_PUBLIC_PRIVY_APP_ID && !landing ? <GoogleLogin /> : null;
}
