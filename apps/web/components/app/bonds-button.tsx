import { ArrowRight, LoaderCircle } from "lucide-react";
import { AssetMark } from "@/components/ui/asset-mark";

const mark = "ring-3 ring-blue transition duration-300 ease-soft";

/** The gift on Home. The two bonds lean apart when you reach for it. */
export function BondsButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="card-lift group/bonds relative isolate mt-6 flex min-h-20 w-full items-center gap-3 overflow-hidden rounded-3xl @3xl:gap-2.5 @5xl:gap-3 bg-blue p-3.5 text-left text-accent-fg transition duration-200 ease-soft active:scale-[0.98]"
    >
      <span aria-hidden className="card-sky absolute inset-0 -z-1" />
      <span aria-hidden className="flex shrink-0">
        <AssetMark code="CETES" className={`${mark} group-hover/bonds:-rotate-12`} />
        <AssetMark code="TESOURO" className={`${mark} -ml-4 group-hover/bonds:translate-x-1 group-hover/bonds:rotate-12`} />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight font-medium tracking-tight whitespace-nowrap">{busy ? "On the way" : "Get free bonds"}</b>
        <span className="mt-0.5 block text-sm text-accent-fg/85">For testing</span>
      </span>
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-fg @3xl:hidden @5xl:flex text-blue transition duration-300 ease-soft group-hover/bonds:translate-x-0.5">
        {busy ? <LoaderCircle className="size-5 animate-spin" /> : <ArrowRight className="size-5" />}
      </span>
    </button>
  );
}
