/** Plain numbers for the screens. Amounts from the chain go through `toNumber` first. */
export const usd = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** A part of one Bitcoin or Ether keeps three digits that count, so a small lock never reads as 0. */
export const units = (n: number) => n.toLocaleString("en-US", n > 0 && n < 1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: n >= 100 ? 0 : 2 });
export const percent = (share: number) => `${(share * 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
export const day = (at: string | number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const date = (at: string | number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
/** The way people say it, for a day close by. */
export function dayName(at: string | number): string {
  const now = new Date();
  if (date(at) === date(now.getTime())) return "Today";
  if (date(at) === date(now.setDate(now.getDate() - 1))) return "Yesterday";
  return date(at);
}
export const time = (at: string | number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
/** Less than a cent is not the same as nothing. */
export const cost = (n: number) => (n > 0 && n < 0.005 ? "Under $0.01" : usd(n));
