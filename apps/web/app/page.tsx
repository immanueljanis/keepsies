import { Landing } from "@/components/landing/landing";
import { readMarket } from "@/lib/market";

/** Seconds before the prices on the page are read again. */
export const revalidate = 300;

export default async function LandingPage() {
  return <Landing market={await readMarket()} />;
}
