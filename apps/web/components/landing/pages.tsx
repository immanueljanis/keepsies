"use client";

import { useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { useVisibleFrame } from "@/lib/use-visible-frame";
import { usd } from "@/lib/format";
import type { Market } from "@/lib/sample";
import { calm, clamp, smooth } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useMarket } from "./market";

const GrowthScene = dynamic(() => import("@/components/three/growth-scene"), { ssr: false });
const CashScene = dynamic(() => import("@/components/three/cash-scene"), { ssr: false });
const FallScene = dynamic(() => import("@/components/three/fall-scene"), { ssr: false });

/** How long a page stays still, in screens, before the next one slides over it. */
const HOLD = 0.6;
const SPENT = 5;
/** A price about a third higher, in whole cents. */
const laterPrice = ({ price }: Market) => Math.round(price.XLM * 135) / 100;
const grown = (market: Market) => (SPENT / market.price.XLM) * laterPrice(market);
/** The price at which the debt reaches the warning. */
const lowPrice = ({ lock, warnAt }: Market) => SPENT / lock.XLM / warnAt;

const PAGES = [
  {
    title: "Price goes up? The gain is yours.",
    note: (market: Market) => `You spent $5 and kept your XLM. At $${laterPrice(market).toFixed(2)} it is worth ${usd(grown(market))}.`,
    link: "Compare keep and sell",
    href: "#cost",
    look: "bg-surface-raised text-text-primary",
    Art: Growth,
  },
  {
    title: "Need cash? Take $1 to $10.",
    note: () => "Same idea, no shop needed. Your coins stay locked, not sold.",
    link: "Try cash out",
    href: "/cash-out",
    look: "bg-blue text-accent-fg",
    Art: Notes,
  },
  {
    title: "Price drops? You see it coming.",
    note: ({ warnAt }: Market) => `Your Home warns you when you owe ${Math.round(warnAt * 100)}% of what is locked. Or turn on Auto-protect, and it sells just enough to repay for you.`,
    link: "Try Auto-protect",
    href: "/protect",
    look: "bg-accent text-accent-fg",
    Art: Fall,
  },
];

/** Full pages that stack. Each one plays its picture, then the next slides over it. */
export function Pages() {
  const market = useMarket();
  const ref = useRef<HTMLElement>(null);
  const pages = useRef<(HTMLDivElement | null)[]>([]);
  useVisibleFrame(ref, (box) => {
    const at = -box.top / innerHeight;
    const still = calm();
    pages.current.forEach((el, i) => {
      if (!el) return;
      const start = i * (1 + HOLD);
      el.style.setProperty("--p", String(still ? 1 : smooth(clamp((at - start + 0.5) / 0.95))));
      const covered = i === PAGES.length - 1 || still ? 0 : clamp((at - start - HOLD) / 1);
      el.style.transform = `scale(${1 - covered * 0.07})`;
    });
  });
  return (
    <section ref={ref} aria-label="What you get">
      {PAGES.map(({ title, note, link, href, look, Art }, i) => (
        <div key={title} className="contents">
          <div className="sticky top-0 h-svh p-3">
            <div
              ref={(el) => { pages.current[i] = el; }}
              data-page
              className={cn(
                "grid h-full origin-top grid-rows-[auto_1fr] items-center gap-6 overflow-hidden rounded-4xl px-6 pt-24 pb-8 shadow-2xl sm:px-14 lg:grid-cols-2 lg:grid-rows-1 lg:py-20",
                look,
              )}
            >
              <div>
                <h2 className="step-title text-balance">{title}</h2>
                <p className="mt-5 max-w-md text-lg font-medium lg:mt-7 lg:text-2xl">{note(market)}</p>
                <Link href={href} className="group mt-4 inline-flex min-h-11 items-center gap-2 text-lg font-medium lg:mt-8">
                  {link}
                  <ArrowRight aria-hidden className="size-5 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
              <div aria-hidden className="flex h-full min-h-0 items-center justify-center">
                <Art />
              </div>
            </div>
          </div>
          <div style={{ height: `${HOLD * 100}svh` }} />
        </div>
      ))}
    </section>
  );
}

function Growth() {
  const market = useMarket();
  return (
    <Picture className="lg:mt-24">
      <GrowthScene />
      <dl className="absolute top-0 left-0 flex gap-8 lg:-top-8 lg:left-4 lg:gap-12">
        <Amount label="Kept" value={usd(grown(market))} className="text-blue" />
        <Amount label="Sold" value={usd(SPENT)} className="text-text-secondary" />
      </dl>
    </Picture>
  );
}

function Amount({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={className}>
      <dt className="text-base font-medium lg:text-xl">{label}</dt>
      <dd className="figure mt-1 text-5xl font-medium lg:text-7xl">{value}</dd>
    </div>
  );
}

function Notes() {
  return (
    <Picture>
      <CashScene />
    </Picture>
  );
}

function Fall() {
  const market = useMarket();
  const [today, low] = [market.price.XLM, lowPrice(market)];
  return (
    <Picture className="lg:mt-24">
      <FallScene from={today} to={low} />
      <dl className="absolute top-0 left-0 flex gap-8 lg:-top-8 lg:left-4 lg:gap-12">
        <Amount label="XLM today" value={`$${today.toFixed(3)}`} className="text-accent-fg/70" />
        <Amount label="If it falls to" value={`$${low.toFixed(2)}`} className="text-accent-fg" />
      </dl>
      <div className="fall-note absolute top-26 right-0 flex items-center gap-3 rounded-3xl bg-surface-raised p-3 pr-5 text-text-primary shadow-2xl lg:top-28 lg:gap-4 lg:p-4 lg:pr-7">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-blue text-accent-fg lg:size-14">
          <TriangleAlert className="size-5 lg:size-6" />
        </span>
        <span>
          <span className="block text-base font-medium lg:text-xl">You owe {usd(SPENT)}</span>
          <span className="block text-sm text-text-secondary lg:text-base">At risk. Repay soon</span>
        </span>
      </div>
    </Picture>
  );
}

function Picture({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("relative size-full min-h-0 flex-1", className)}>{children}</div>;
}
