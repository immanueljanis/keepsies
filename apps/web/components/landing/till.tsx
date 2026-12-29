import type { Ref } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Usd } from "@/components/ui/money";
import { SAMPLE } from "@/lib/sample";

const PART = "flex h-108 flex-col px-7 py-7";

/** The shop's printer. The bill comes out first, the paid slip follows and pushes it down. */
export function Till({ ref, paper }: { ref: Ref<HTMLDivElement>; paper: Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} aria-hidden className="absolute top-0 left-0 w-96 will-change-transform max-lg:hidden">
      <div className="till relative z-10 flex h-28 items-start justify-between rounded-4xl px-7 pt-6 text-accent-fg">
        <span className="text-xl font-medium tracking-tight">{SAMPLE.shop}</span>
        <i className="mt-2 block size-2.5 rounded-full bg-blue-mid" />
        <i className="absolute inset-x-5 bottom-4 block h-2.5 rounded-full bg-accent ring-1 ring-accent-fg/15" />
      </div>
      <div className="absolute inset-x-9 top-23 z-20 h-[60rem] overflow-hidden">
        <div ref={paper} className="paper absolute inset-x-0 top-0 bg-surface-raised text-text-primary will-change-transform">
          <div className={`${PART} justify-between`}>
            <div className="flex justify-between text-lg">
              <span>{SAMPLE.title}</span>
              <span>$5.00</span>
            </div>
            <div>
              <p className="text-xl font-medium">Received</p>
              <Usd value={SAMPLE.usd} className="figure-lg mt-3 block" />
              <p className="mt-4 text-lg text-text-secondary">Full price, in USDC</p>
            </div>
            <p className="rounded-2xl bg-blue py-4 text-center text-2xl font-medium tracking-tight text-accent-fg">Paid</p>
          </div>
          <div className={`${PART} items-center justify-between border-t-2 border-dashed border-border-default`}>
            <div className="flex w-full items-end justify-between">
              <span className="text-lg">{SAMPLE.title}</span>
              <Usd value={SAMPLE.usd} className="figure-sm" />
            </div>
            <QRCodeSVG value="Keepsies" size={228} bgColor="transparent" fgColor="currentColor" />
            <span className="text-lg font-medium">Scan to pay</span>
          </div>
        </div>
        <i className="absolute inset-x-0 top-0 block h-5 bg-linear-to-b from-accent/35 to-transparent" />
      </div>
    </div>
  );
}
