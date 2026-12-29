import { AssetMark } from "@/components/ui/asset-mark";
import { ASSET_NAMES } from "@/lib/screens";
import { Reveal } from "./reveal";

/** What else you can pay against: every coin with its own logo. */
export function Coins() {
  return (
    <section id="coins" className="mx-auto max-w-7xl scroll-mt-4 px-5 pb-28 sm:px-8 sm:pb-44">
      <Reveal>
        <h2 className="step-title text-balance">
          Got bonds? Euros? Bitcoin?
          <br />
          <span className="text-blue">They work too.</span>
        </h2>
      </Reveal>
      <ul className="mt-12 grid grid-cols-4 gap-x-3 gap-y-9 sm:mt-20 lg:grid-cols-8">
        {Object.entries(ASSET_NAMES).map(([code, name], i) => (
          <li key={code} className="min-w-0">
            <Reveal order={i} className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <AssetMark code={code} className="size-16 transition-transform duration-300 ease-soft hover:-translate-y-2 sm:size-22" />
              <h3 className="mt-4 text-sm font-medium tracking-tight sm:text-xl">{code}</h3>
              <p className="text-xs text-text-secondary sm:text-base">{name}</p>
            </Reveal>
          </li>
        ))}
      </ul>
      <Reveal>
        <p className="mt-12 text-base text-text-secondary">Test tokens for now, with prices copied from mainnet.</p>
      </Reveal>
    </section>
  );
}
