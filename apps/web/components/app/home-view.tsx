"use client";

import Link from "next/link";
import { Banknote, Eye, EyeOff, ScanLine, ShieldCheck, UserRound } from "lucide-react";
import { AssetMark } from "@/components/ui/asset-mark";
import { ButtonLink } from "@/components/ui/button";
import { Dust } from "@/components/ui/dust";
import { iconButton } from "@/components/ui/icon-link";
import { Problem } from "@/components/problem";
import { Screen } from "@/components/ui/screen";
import { Status } from "@/components/ui/status";
import { TestTag, Wordmark } from "@/components/ui/wordmark";
import { cost, units, usd } from "@/lib/format";
import { cn, place } from "@/lib/utils";
import { GiftButton } from "./gift-button";
import { TabBar } from "./tab-bar";

export interface AssetRow {
  id: string;
  code: string;
  name: string;
  total: number;
  locked: number;
  value: number;
}

const LEVELS = {
  safe: { tone: "good", label: "Safe" },
  watch: { tone: "warn", label: "Keep an eye on it" },
  risk: { tone: "warn", label: "At risk. Repay soon" },
} as const;

interface Props {
  spend: number;
  assets: AssetRow[];
  debt: number;
  /** What the locked bonds pay in a year, and what the debt costs at the higher rate of our pool and mainnet, in dollars. */
  income?: number;
  interest?: number;
  level: keyof typeof LEVELS;
  problem?: string | null;
  gift?: { busy: boolean; get: () => void } | null;
  /** What happened lately. */
  diary?: React.ReactNode;
  privacy?: { hidden: boolean; toggle: () => void };
  account?: { open: boolean; toggle: () => void; sheet: React.ReactNode };
}

export function HomeHeader({ onAccount }: { onAccount?: () => void }) {
  return (
    <div className="flex flex-1 items-center @3xl:hidden">
      <Wordmark />
      <div className="ml-auto flex min-h-12 items-center gap-2.5">
        <TestTag />
        {onAccount && (
          <button type="button" aria-label="Account" onClick={onAccount} className={iconButton}>
            <UserRound aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);

/** Covered, it keeps its width, so the sentence around it does not move. */
function Amount({ value, hidden }: { value: number; hidden: boolean }) {
  return (
    <span className="whitespace-nowrap text-blue">
      <Dust on={hidden}>{usd(value)}</Dust>
      {hidden && <span className="sr-only">a hidden amount</span>}
    </span>
  );
}

/** The one thing to know, as a sentence. */
function Sentence({ spend, assets, hidden }: { spend: number; assets: AssetRow[]; hidden: boolean }) {
  const held = assets.filter(({ total }) => total > 0);
  const names = held.length > 3 ? [held[0].code, `${held.length - 1} more`] : held.map(({ code }) => code);
  const kept = held.length === 1 ? `${units(held[0].total)} ${held[0].code}` : list(names);
  return (
    <h1 className="come-in text-[2.5rem] leading-[1.04] font-medium tracking-[-0.055em] @3xl:text-5xl @3xl:leading-[1.04] @5xl:text-[4rem]">
      You can spend <Amount value={spend} hidden={hidden} />
      {spend > 0 && kept ? (
        <>
          {" "}
          and still keep your <span className="whitespace-nowrap">{kept}.</span>
        </>
      ) : (
        " right now."
      )}
    </h1>
  );
}

export function HomeView({ spend, assets, debt, income = 0, interest = 0, level, problem, gift, diary, privacy, account }: Props) {
  const hidden = privacy?.hidden ?? false;
  const total = assets.reduce((sum, { value }) => sum + value, 0);
  return (
    <Screen
      wide
      open={account?.open}
      onClose={account?.toggle}
      sheetLabel="Account"
      sheet={account?.sheet}
      header={<HomeHeader onAccount={account?.toggle ?? (() => {})} />}
      footer={<TabBar active="/home" />}
      lead={
        <>
          <section className="shrink-0 pt-4 pb-3 @3xl:pt-0 @3xl:pb-6">
            <Sentence spend={spend} assets={assets} hidden={hidden} />
            <div className="come-in mt-7 flex gap-2 [--at:2] @3xl:mt-8">
              <ButtonLink href="/scan" size="md" className="flex-1 @max-[23.5rem]:px-3 @3xl:flex-none @3xl:px-7 @max-[23.5rem]:[&_svg]:hidden">
                <ScanLine aria-hidden />
                Scan to pay
              </ButtonLink>
              <ButtonLink href="/cash-out" size="md" variant="secondary" className="flex-1 @max-[23.5rem]:px-3 @3xl:flex-none @3xl:px-7 @max-[23.5rem]:[&_svg]:hidden">
                <Banknote aria-hidden />
                Cash out
              </ButtonLink>
              {privacy && (
                <button
                  type="button"
                  aria-label={hidden ? "Show what you can spend" : "Hide what you can spend"}
                  onClick={privacy.toggle}
                  className={cn(iconButton, "size-14")}
                >
                  {hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </button>
              )}
            </div>
          </section>
          {(debt > 0 || assets.some(({ locked }) => locked > 0)) && (
            <section className="come-in flex shrink-0 items-center justify-between gap-3 rounded-3xl bg-surface-raised py-3.5 pr-3.5 pl-5 [--at:3]">
              <div>
                <h2 className="flex flex-wrap items-baseline gap-x-2.5 text-xl font-medium tracking-tight">
                  {debt > 0 ? (
                    <>
                      You owe {usd(debt)}
                      <Status tone={LEVELS[level].tone}>{LEVELS[level].label}</Status>
                    </>
                  ) : (
                    "Repaid, but still locked"
                  )}
                </h2>
                {debt > 0 && income > 0 && (
                  <p className="mt-0.5 text-sm text-text-secondary">
                    Your locked bonds pay {cost(income / 12)} a month{income > interest && ", more than the loan costs"}.
                  </p>
                )}
                {debt > 0 && (
                  <Link href="/protect" className="-mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-blue">
                    <ShieldCheck aria-hidden className="size-4" />
                    Auto-protect
                  </Link>
                )}
              </div>
              <ButtonLink href="/repay" size="sm" variant="soft">
                {debt > 0 ? "Repay" : "Unlock"}
              </ButtonLink>
            </section>
          )}
          {diary}
        </>
      }
    >
      <Problem text={problem ?? null} />
      <section>
        <h2 className="come-in flex min-h-11 items-center text-2xl font-medium tracking-tighter [--at:3] max-@3xl:mt-3">What you keep</h2>
        <ul>
          {assets.map(({ id, code, name, total, locked, value }, i) => (
            <li key={id} style={place(4 + i)} className="come-in flex items-center gap-3.5 border-b border-border-default py-3 text-base">
              <AssetMark code={code} />
              <span className="min-w-0 flex-1">
                <b className="block font-medium">{code}</b>
                <span className="block text-sm text-text-secondary">
                  {total === 0 ? name : locked > 0 ? `${units(total)}, ${units(locked)} locked` : units(total)}
                </span>
              </span>
              <span className="tabular-nums">{usd(value)}</span>
            </li>
          ))}
        </ul>
        <p style={place(4 + assets.length)} className="come-in flex justify-between pt-4 text-lg font-medium">
          Total <span className="tabular-nums">{usd(total)}</span>
        </p>
        {gift && (
          <div style={place(5 + assets.length)} className="come-in">
            <GiftButton busy={gift.busy} onClick={gift.get} />
          </div>
        )}
      </section>
    </Screen>
  );
}
