"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp } from "lucide-react";
import { StellarIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { CoinStack } from "@/components/ui/coin-stack";
import { SITE } from "@/lib/site";
import { useVisibleFrame } from "@/lib/use-visible-frame";
import { calm, clamp } from "@/lib/motion";
import { Reveal } from "./reveal";

const LINKS = [
  { title: "Learn", items: [["How it works", "#how"], ["Keep or sell", "#cost"]] },
  { title: "App", items: [["Home", "/home"], ["Scan to pay", "/scan"], ["Cash out", "/cash-out"], ["Repay", "/repay"], ["Auto-protect", "/protect"]] },
  { title: "Shops", items: [["Open a shop", "/shop"], ["How it pays", "#shop"]] },
];
const LINK = "inline-flex min-h-11 items-center gap-1.5 text-base transition-colors duration-200";

export function Closing() {
  const ref = useRef<HTMLElement>(null);
  const word = useRef<HTMLParagraphElement>(null);
  const glass = useRef<HTMLDivElement>(null);

  useVisibleFrame(ref, (box) => {
    const p = clamp((innerHeight - box.top) / Math.min(box.height, innerHeight));
    word.current!.style.transform = calm() ? "" : `translate3d(0, ${(1 - p) * 55}%, 0)`;
  });

  const light = (e: React.PointerEvent) => {
    const box = glass.current!.getBoundingClientRect();
    glass.current!.style.setProperty("--x", `${e.clientX - box.left}px`);
    glass.current!.style.setProperty("--y", `${e.clientY - box.top}px`);
  };

  return (
    <footer
      ref={ref}
      onPointerMove={light}
      className="relative isolate mt-3 overflow-hidden rounded-t-4xl px-3 pt-20 pb-3 text-accent-fg sm:px-8 sm:pt-28 sm:pb-8"
    >
      <div aria-hidden className="blue-bg absolute inset-0 -z-10" />
      <p ref={word} aria-hidden className="giant giant-lit text-center will-change-transform select-none">
        {SITE.name}
      </p>
      <div ref={glass} className="glass relative mx-auto -mt-[8vw] max-w-7xl rounded-4xl px-6 py-10 sm:p-14">
        <div className="grid gap-14 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
          <Reveal className="flex flex-col items-start">
            <p className="text-2xl font-semibold tracking-tighter">{SITE.name}</p>
            <h2 className="mt-5 text-4xl font-medium tracking-tighter sm:text-6xl">Keep it. Spend anyway.</h2>
            <p className="mt-3 text-base text-accent-fg/80">On Stellar testnet. No real money.</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
              <ButtonLink href="/home" variant="secondary" size="md">
                Open app
              </ButtonLink>
              <Link href="#how" className={`${LINK} group font-medium`}>
                See how
                <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </Reveal>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            {LINKS.map(({ title, items }, i) => (
              <Reveal key={title} order={i + 1}>
                <h3 className="mb-2 text-sm text-accent-fg/80">{title}</h3>
                <ul>
                  {items.map(([label, href]) => (
                    <li key={label}>
                      <Link href={href} className={`${LINK} hover:text-blue-light`}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </nav>
        </div>

        <dl className="mt-12 flex flex-wrap gap-x-14 gap-y-7 border-t border-accent-fg/20 pt-8">
          <div>
            <dt className="text-sm text-accent-fg/80">Built on</dt>
            <dd className="mt-2 flex items-center gap-2.5 text-lg font-medium">
              <StellarIcon className="size-6" />
              Stellar
            </dd>
          </div>
          <div>
            <dt className="text-sm text-accent-fg/80">You lock</dt>
            <dd className="mt-1.5">
              <CoinStack className="*:ring-blue-deep" />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-accent-fg/80">Shops get</dt>
            <dd className="mt-2 text-lg font-medium">USDC</dd>
          </div>
        </dl>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 border-t border-accent-fg/20 pt-5">
          <p className="text-sm text-accent-fg/80">© 2026 {SITE.name}</p>
          <Link href="#top" className={`${LINK} group`}>
            Back to top
            <ArrowUp aria-hidden className="size-4 transition-transform duration-200 group-hover:-translate-y-1" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
