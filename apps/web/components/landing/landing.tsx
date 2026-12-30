import type { Market } from "@/lib/sample";
import { Balance } from "./balance";
import { BondPays } from "./bond-pays";
import { Closing } from "./closing";
import { Coins } from "./coins";
import { LitText } from "./lit-text";
import { MarketProvider } from "./market";
import { Pages } from "./pages";
import { ShopBand } from "./shop-band";
import { SiteNav } from "./site-nav";
import { Story } from "./story";

export function Landing({ market }: { market: Market }) {
  return (
    <MarketProvider value={market}>
      <SiteNav />
      <main>
        <Story />
        <LitText />
        <Coins />
        <BondPays />
        <Pages />
        <Balance />
        <ShopBand />
      </main>
      <Closing />
    </MarketProvider>
  );
}
