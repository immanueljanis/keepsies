"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { parseDollars, toNumber } from "@keepsies/core/money.ts";
import { inDollars, localAmount, localText } from "@keepsies/core/rates.ts";
import { AmountInput } from "@/components/ui/amount-input";
import { usd } from "@/lib/format";
import { useRates } from "@/lib/rates";
import { store, useStored } from "@/lib/store";

const DOLLARS = "USDC";
const CURRENCY = "keepsies.currency";
const SYMBOLS: Record<string, string> = { [DOLLARS]: "$", IDR: "Rp", MXN: "MX$", BRL: "R$", EUR: "€", PHP: "₱" };

interface Price {
  /** In USDC. Null as long as there is no price, or no exchange rate for it. */
  amount: bigint | null;
  /** The price as the shop wrote it, or nothing for dollars. */
  local: string;
  input: React.ReactNode;
}

/**
 * A price in USDC, or in local money that turns into USDC. The browser remembers the choice.
 * A typed number belongs to the currency it was typed in, so 25,000 rupiah can never become 25,000 dollars.
 */
export function usePrice(id: string, className?: string): Price {
  const { fiat } = useRates();
  const chosen = useStored(CURRENCY);
  const code = chosen !== null && Object.hasOwn(SYMBOLS, chosen) ? chosen : DOLLARS;
  const [typed, setTyped] = useState({ code, text: "" });
  const text = typed.code === code ? typed.text : "";
  const inLocal = code !== DOLLARS;
  const rate = fiat[code];
  const number = inLocal ? localAmount(text, code) : null;
  const amount = inLocal ? (number && rate ? inDollars(number, rate) : null) : parseDollars(text);
  const note = !rate ? `Waiting for the rate of ${code}. You can also choose ${DOLLARS}.` : `${amount ? `${usd(toNumber(amount))} in USDC. ` : ""}$1 is ${localText(code, rate)}`;
  return {
    amount,
    local: number ? localText(code, number) : "",
    input: (
      <AmountInput
        id={id}
        label="Amount in"
        spoken={`Amount in ${code}`}
        value={text}
        onChange={(next) => setTyped({ code, text: next })}
        symbol={SYMBOLS[code]}
        maxLength={inLocal ? 12 : 8}
        className={text.length > 5 ? "figure-md" : className}
        unit={
          <span className="relative inline-flex">
            <select
              aria-label="Currency"
              value={code}
              onChange={(event) => store(CURRENCY, event.target.value)}
              className="min-h-11 cursor-pointer appearance-none rounded-full bg-surface-raised pr-10 pl-4 text-base font-medium text-text-primary"
            >
              {Object.keys(SYMBOLS)
                .filter((option) => option === DOLLARS || option === code || fiat[option])
                .map((option) => (
                  <option key={option}>{option}</option>
                ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2" />
          </span>
        }
        note={inLocal && note}
      />
    ),
  };
}
