"use client";

import type { Ref } from "react";
import { HomeView } from "@/components/app/home-view";
import { PaidView } from "@/components/app/paid-view";
import { PayView } from "@/components/app/pay-view";
import { ScanFrame } from "@/components/app/scan-frame";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { Done } from "@/components/ui/done";
import { Toast } from "@/components/ui/toast";
import { Usd } from "@/components/ui/money";
import { Screen } from "@/components/ui/screen";
import { QRCodeSVG } from "qrcode.react";
import { units } from "@/lib/format";
import { SAMPLE, type AssetCode } from "@/lib/sample";
import { ASSET_NAMES } from "@/lib/screens";
import { useMarket } from "./market";

/** The sample wallet: enough of every asset for the $5 bill. */
const HELD: Record<AssetCode, number> = { XLM: 5000, CETES: 400, TESOURO: 80, USTRY: 20, EURC: 20, PYUSD: 20, BTC: 0.0005, ETH: 0.015 };
const CODES = Object.keys(HELD) as AssetCode[];
const PHONE =
  "white-page absolute top-0 left-0 h-phone-tall w-phone overflow-hidden rounded-4xl bg-surface-base shadow-2xl ring-8 ring-accent select-none will-change-transform";
const done = <Button block>Done</Button>;
const scan = (
  <Screen header={<TopBar title="Scan to pay" />}>
    <ScanFrame>
      <QRCodeSVG value="Keepsies" size={150} bgColor="transparent" fgColor="currentColor" />
    </ScanFrame>
  </Screen>
);

function Receipt() {
  return (
    <PaidView
      kind="pay"
      to={SAMPLE.shop}
      note={SAMPLE.title}
      amount={SAMPLE.usd}
      code="XLM"
      locked={useMarket().lock.XLM}
      at={Date.UTC(2026, 11, 28, 12)}
    />
  );
}

type Parts = Record<"ref" | "screens" | "flood" | "toast", Ref<HTMLDivElement>> & { tick: Ref<SVGPathElement> };

/** One payment locks one asset, so the most valuable one sets what the wallet can spend. The real app screens: home first, then one per step. The story fades between them. */
export function BuyerPhone({ ref, screens, flood, tick, toast }: Parts) {
  const { price, lock, spendShare, rate, fall } = useMarket();
  const rows = CODES.map((code) => ({ id: code, code, name: ASSET_NAMES[code], total: HELD[code], locked: 0, value: HELD[code] * price[code] }));
  const choices = CODES.map((code) => ({ id: code, code, locks: lock[code], value: lock[code] * price[code], enough: lock[code] <= HELD[code] }));
  const terms = { amount: SAMPLE.usd, code: "XLM", locks: lock.XLM, rate, owedAfter: SAMPLE.usd, fall };
  return (
    <div ref={ref} aria-hidden inert className={PHONE}>
      <div ref={screens} className="h-full *:absolute *:inset-0">
        <HomeView spend={Math.max(...rows.map(({ value }) => value)) * spendShare} assets={rows} debt={0} level="safe" />
        {scan}
        <PayView shop={SAMPLE.shop} note={SAMPLE.title} amount={SAMPLE.usd} choices={choices} chosen="XLM" terms={terms} open />
        <Receipt />
        <Done
          title="Repaid and unlocked"
          figure={<Usd value={SAMPLE.usd} className="figure-lg" />}
          rows={[{ label: "Unlocked", value: `${units(lock.XLM)} XLM`, good: true }]}
          footer={done}
        />
      </div>
      <div ref={flood} className="absolute inset-0 z-10 flex items-center justify-center bg-status-positive text-accent-fg opacity-0">
        <svg viewBox="0 0 24 24" className="size-44" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path ref={tick} d="M5 12.5l4.6 4.6L19 7.6" pathLength={1} strokeDasharray="1" />
        </svg>
      </div>
      <Toast ref={toast} title={`${SAMPLE.shop} got $5.00`} note="Your XLM is still yours" />
    </div>
  );
}

/** Stands beside the main phone in the hero, then makes room for the steps. */
export function SidePhone({ ref, show }: { ref: Ref<HTMLDivElement>; show: "scan" | "paid" }) {
  return (
    <div ref={ref} aria-hidden inert className={`${PHONE} max-lg:hidden`}>
      {show === "scan" ? scan : <Receipt />}
    </div>
  );
}
