import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** The place in line of a part with the `come-in` animation. */
export const place = (at: number) => ({ "--at": at }) as React.CSSProperties;
