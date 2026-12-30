"use client";

import { Component, useEffect, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { closeGoogle, giveUp, useGoogle, type Step } from "@/lib/google";
import { Problem } from "./problem";

const LONGEST_MS: Record<Step, number> = { asked: 45_000, opening: 120_000 };

/** Privy is large, so only a person who chose Google loads it. */
const GoogleWallet = dynamic(
  () =>
    import("./google-wallet").catch(() => {
      giveUp("Google sign-in could not load. Reload the page and try again.");
      return { default: () => null };
    }),
  { ssr: false },
);

/** Privy refuses some windows, such as one without HTTPS. The rest of the app must go on. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch() {
    closeGoogle("Google sign-in does not work in this window. Make a test wallet.");
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

export default function GoogleLogin() {
  const { step, address, problem } = useGoogle();
  useEffect(() => {
    if (!step) return;
    const timer = setTimeout(() => giveUp("Google sign-in took too long. Try again."), LONGEST_MS[step]);
    const onShow = (event: PageTransitionEvent) => event.persisted && closeGoogle(null);
    window.addEventListener("pageshow", onShow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", onShow);
    };
  }, [step]);
  return (
    <>
      {(step || address) && (
        <Guard>
          <GoogleWallet />
        </Guard>
      )}
      <Problem text={problem} />
    </>
  );
}
