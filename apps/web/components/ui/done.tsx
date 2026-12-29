import { Check, X } from "lucide-react";
import { IconLink } from "./icon-link";
import { Rows, type Row } from "./rows";
import { Screen } from "./screen";

type Props = {
  title: string;
  figure: React.ReactNode;
  note?: string;
  rows: Row[];
  actions?: React.ReactNode;
  footer: React.ReactNode;
};

/** The good news fills the screen, the details sit under it. */
export function Done({ title, figure, note, rows, actions, footer }: Props) {
  return (
    <div className="@container relative h-full overflow-hidden">
    <Screen
      header={
        <>
          <span className="pl-1 text-lg font-medium tracking-tight @3xl:pl-0 @3xl:text-4xl @3xl:tracking-tighter">Transaction success</span>
          <div className="ml-auto">
            <IconLink href="/home" label="Close">
              <X />
            </IconLink>
          </div>
        </>
      }
      footer={footer}
      lead={
        <div
          role="status"
          className="flex min-h-76 flex-1 flex-col justify-between rounded-4xl bg-status-positive p-6 text-accent-fg [&_[aria-hidden]>span]:text-accent-fg/80"
        >
          <span
            aria-hidden
            className="flex size-16 animate-pop items-center justify-center rounded-full bg-surface-raised text-status-positive"
          >
            <Check className="size-8" strokeWidth={2.6} />
          </span>
          <div>
            {figure}
            <h1 className="mt-5 text-3xl font-medium tracking-tight">{title}</h1>
            {note && <p className="mt-1.5 text-base">{note}</p>}
          </div>
        </div>
      }
    >
      <div className="rounded-3xl bg-surface-raised">
        <Rows rows={rows} />
      </div>
      {actions && <div className="grid grid-cols-2 gap-2">{actions}</div>}
    </Screen>
    <i aria-hidden className="pay-flood" />
    </div>
  );
}
