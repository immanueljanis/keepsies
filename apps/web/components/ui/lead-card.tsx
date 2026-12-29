import { cn } from "@/lib/utils";
import { CardRibbons } from "./ribbons";

/** What the screen is about. A grey well on a phone, the blue card in a wide window. */
export function LeadCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <section
      className={cn(
        "well lead-fill relative isolate rounded-3xl px-4 text-center",
        "@3xl:card-lift @3xl:rounded-4xl @3xl:p-7 @3xl:text-left @3xl:text-accent-fg",
        "@3xl:[&_.figure]:justify-start @3xl:[&_.figure]:font-medium @3xl:[&_.text-center]:text-left @3xl:[&_.text-text-secondary]:text-accent-fg/85 @3xl:[&_:focus-visible]:outline-accent-fg",
        className,
      )}
    >
      <div aria-hidden className="card-sky absolute inset-0 -z-1 hidden overflow-hidden rounded-4xl @3xl:block">
        <CardRibbons />
      </div>
      {children}
    </section>
  );
}
