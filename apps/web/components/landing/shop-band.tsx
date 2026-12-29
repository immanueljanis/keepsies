"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Check, Store } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Usd } from "@/components/ui/money";
import { TestTag } from "@/components/ui/wordmark";
import { useInView } from "@/lib/use-in-view";
import { useVisibleFrame } from "@/lib/use-visible-frame";
import { usd } from "@/lib/format";
import { SAMPLE } from "@/lib/sample";
import { calm, clamp, smooth } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";

const SALES = [
  { title: "Two coffees", usd: 5 },
  { title: "Croissant", usd: 3.5 },
  { title: "Iced latte", usd: 4 },
  { title: "Lunch set", usd: 9 },
  { title: "Beans, 250 g", usd: 8 },
];
const WAIT = { code: 2200, paid: 2000 };
const sale = (n: number) => SALES[n % SALES.length];
const STEPS = ["Type the price", "They scan", "You get USDC"];

/** What a shop sees all day: a price, a scan, and the money in. */
export function ShopBand() {
  const ref = useRef<HTMLElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const view = useInView(screen, 0.3);
  // Even beats show a code, odd beats show it paid.
  const [beat, setBeat] = useState(5);
  const paid = beat % 2 === 1;
  const now = Math.floor(beat / 2);
  const done = paid ? now + 1 : now;

  useEffect(() => {
    if (view !== "on" || calm()) return;
    const id = setTimeout(() => setBeat(beat + 1), paid ? WAIT.paid : WAIT.code);
    return () => clearTimeout(id);
  }, [view, beat, paid]);

  useVisibleFrame(ref, () => {
    const box = screen.current!.parentElement!.getBoundingClientRect();
    const p = calm() ? 1 : smooth(clamp((innerHeight - box.top) / (innerHeight * 0.75)));
    screen.current!.style.transform = `rotateX(${(1 - p) * 34}deg) scale(${0.86 + p * 0.14})`;
  });

  const total = Array.from({ length: done }, (_, i) => sale(i).usd).reduce((a, b) => a + b, 0);

  return (
    <section ref={ref} id="shop" className="mx-auto max-w-7xl scroll-mt-4 px-4 pt-28 pb-32 sm:px-8 sm:pb-44">
      <Reveal className="flex flex-col items-center text-center">
        <h2 className="step-title max-w-4xl text-balance">Own a shop? Get paid in dollars.</h2>
        <p className="mt-6 max-w-xl text-lg font-medium text-text-secondary sm:text-2xl">
          Your customer holds crypto. You never touch it.
        </p>
        <ButtonLink href="/shop" className="mt-8">
          Open a shop
          <ArrowRight aria-hidden />
        </ButtonLink>
      </Reveal>

      <div aria-hidden className="mt-16 perspective-distant">
        <div ref={screen} className="tablet mx-auto max-w-5xl origin-bottom rounded-4xl bg-surface-base p-4 will-change-transform sm:p-6">
          <div className="flex items-center gap-3 px-1 pb-4">
            <Store className="size-5" />
            <b className="text-lg font-medium tracking-tight">{SAMPLE.shop}</b>
            <TestTag />
          </div>
          <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
            <div className="relative h-112 overflow-hidden rounded-3xl bg-surface-raised">
              <div className="flex h-full flex-col items-center justify-between py-8">
                <div className="text-center">
                  <p className="text-lg text-text-secondary">{sale(now).title}</p>
                  <Usd value={sale(now).usd} className="figure-lg mt-2 block" />
                </div>
                <QRCodeSVG value={`Keepsies ${sale(now).title}`} size={190} bgColor="transparent" fgColor="currentColor" />
                <p className="text-base font-medium">Waiting for the scan</p>
              </div>
              <div
                data-on={paid}
                className="paid-cover absolute inset-0 flex flex-col items-center justify-center gap-6 bg-blue text-accent-fg"
              >
                <span className="flex size-24 items-center justify-center rounded-full bg-surface-raised text-blue">
                  <Check className="size-12" strokeWidth={2.4} />
                </span>
                <span className="figure figure-lg">+{usd(sale(now).usd)}</span>
                <span className="text-xl font-medium">In your wallet, in USDC</span>
              </div>
            </div>
            <div className="flex h-112 flex-col overflow-hidden rounded-3xl bg-surface-raised p-6 max-md:h-88">
              <p className="text-base text-text-secondary">Received today</p>
              <p key={total} className="mt-2 animate-rise">
                <Usd value={total} className="figure-md" />
              </p>
              <ul className="mt-6 border-t border-border-default">
                {Array.from({ length: Math.min(done, 5) }, (_, i) => done - 1 - i).map((n) => (
                  <li key={n} className="flex animate-rise items-center justify-between border-b border-border-default py-3.5 text-base">
                    <span>{sale(n).title}</span>
                    <b className="font-medium text-blue">+{usd(sale(n).usd)}</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <ol className="mx-auto mt-12 grid max-w-5xl gap-6 sm:grid-cols-3">
        {STEPS.map((step, i) => {
          const on = paid ? i === 2 : i === 1;
          return (
            <li key={step} className="flex items-center gap-3 text-xl font-medium tracking-tight sm:justify-center">
              <span
                className={cn(
                  "flex size-9 items-center justify-center rounded-full text-base transition-colors duration-300",
                  on ? "bg-blue text-accent-fg" : "bg-surface-sunken",
                )}
              >
                {i + 1}
              </span>
              {step}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
