import Link from "next/link";
import { TestTag, Wordmark } from "@/components/ui/wordmark";

export const PANEL = "flex min-w-0 flex-col rounded-4xl p-5 md:p-8";
const LINK = "flex min-h-11 items-center text-text-secondary underline-offset-4 hover:underline";

interface Props {
  shop?: string;
  onChange?: () => void;
  back?: boolean;
  children: React.ReactNode;
}

/** The counter screen: wide on a tablet, one column on a phone. */
export function ShopShell({ shop, onChange, back, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col gap-5 px-4 pt-5 pb-6 md:px-9">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Wordmark />
        <TestTag />
        <div className="ml-auto flex items-center gap-4 text-base">
          {shop && <b className="max-w-48 truncate font-medium">{shop}</b>}
          {onChange && (
            <button type="button" onClick={onChange} className={LINK}>
              Change
            </button>
          )}
          <Link href={back ? "/shop" : "/home"} className={LINK}>
            {back ? "New bill" : "Buyer app"}
          </Link>
        </div>
      </header>
      {children}
    </div>
  );
}
