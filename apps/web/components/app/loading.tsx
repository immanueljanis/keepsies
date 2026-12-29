import { Screen } from "@/components/ui/screen";

/** Keeps the shape of the screen while the network answers. */
export function Loading({ header, footer, label }: { header: React.ReactNode; footer?: React.ReactNode; label: string }) {
  return (
    <Screen header={header} footer={footer} lead={<div aria-hidden className="well h-60 animate-pulse rounded-3xl @3xl:h-auto @3xl:flex-1" />}>
      <p role="status" className="sr-only">{label}</p>
      <div aria-hidden className="h-40 animate-pulse rounded-3xl bg-surface-raised" />
    </Screen>
  );
}
