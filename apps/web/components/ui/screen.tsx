"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  header: React.ReactNode;
  /** Where you are in a flow, above everything else. */
  progress?: React.ReactNode;
  footer?: React.ReactNode;
  /** What the screen is about. It comes first on a phone and gets its own column when there is room. */
  lead?: React.ReactNode;
  /** A broad lead that scrolls, with a narrow column that stays beside it. */
  wide?: boolean;
  /** For a first step without a title: in a wide window it sits in the middle. */
  centered?: boolean;
  children?: React.ReactNode;
  sheet?: React.ReactNode;
  sheetLabel?: string;
  open?: boolean;
  onClose?: () => void;
};

/**
 * One screen: header, scrolling body, pinned footer, and an optional sheet.
 * It follows the width it is given, not the window, so the phones on the landing page stay phones.
 */
export function Screen({ header, progress, footer, lead, wide = false, centered = false, children, sheet, sheetLabel, open = false, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open || !onClose) return;
    const opener = document.activeElement as HTMLElement | null;
    // The sheet still waits below the edge, and focus would scroll the page to it.
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
    // Focus moves when the sheet opens or closes, not when the handler changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // One width for every screen, so titles and content keep their left edge from page to page.
  const column = "@3xl:max-w-6xl";

  return (
    <div className="@container relative h-full overflow-hidden bg-surface-base">
      <div
        inert={open}
        className={cn(
          "flex h-full flex-col transition duration-300 ease-soft @3xl:overflow-y-auto",
          open && "opacity-45 blur-sm",
        )}
      >
        <header className={cn("safe-top relative z-10 flex items-center px-4 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-linear-to-b after:from-surface-base after:to-transparent @3xl:after:hidden @3xl:mx-auto @3xl:w-full @3xl:pt-10", column)}>{header}</header>
        {progress && <div className={cn("px-4 pt-4 @3xl:mx-auto @3xl:w-full @3xl:pt-7", column)}>{progress}</div>}
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col @3xl:mx-auto @3xl:w-full @3xl:flex-none @3xl:gap-y-4 @3xl:px-4 @3xl:pt-6 @3xl:pb-10",
            lead && "@3xl:grid @3xl:grid-cols-2 @3xl:grid-rows-[auto_1fr] @3xl:gap-x-6",
            wide && "@3xl:grid-cols-[minmax(0,1fr)_16rem] @3xl:gap-x-10 @5xl:grid-cols-[minmax(0,1fr)_19rem] @5xl:gap-x-16",
            centered ? "@3xl:my-auto @3xl:max-w-xl" : column,
          )}
        >
          <main className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 pb-8", lead ? "@3xl:contents" : "@3xl:max-w-xl @3xl:overflow-visible @3xl:p-0")}>
            {lead ? (
              <>
                <div className="contents @3xl:row-span-2 @3xl:flex @3xl:min-h-104 @3xl:flex-col @3xl:gap-4">{lead}</div>
                <div className={cn("contents @3xl:flex @3xl:min-w-0 @3xl:flex-col @3xl:gap-4", wide && "@3xl:sticky @3xl:top-16 @3xl:row-span-2 @3xl:self-start")}>{children}</div>
              </>
            ) : (
              children
            )}
          </main>
          {footer && <div className={cn("safe-bottom relative flex flex-col gap-2 px-4 pt-1 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-surface-base before:to-transparent @3xl:before:hidden @3xl:w-full @3xl:p-0", lead ? "@3xl:self-end" : "@3xl:max-w-xl", wide && "@3xl:hidden")}>{footer}</div>}
        </div>
      </div>
      {sheet && (
        <>
          <div
            aria-hidden
            onClick={onClose}
            className={cn("absolute inset-0", !open && "pointer-events-none")}
          />
          {/* A dialog sits in the middle of the window, so it reaches back over the menu. */}
          <section
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={sheetLabel}
            tabIndex={-1}
            inert={!open}
            className={cn(
              "absolute inset-x-2 bottom-2 max-h-[92%] overflow-y-auto rounded-4xl bg-surface-overlay px-4 pt-3 pb-4 shadow-2xl outline-none transition duration-350 ease-soft @3xl:inset-0 @3xl:-left-(--menu,0px) @3xl:m-auto @3xl:h-fit @3xl:w-110 @3xl:p-6",
              !open && "translate-y-[110%] shadow-none @3xl:translate-y-4 @3xl:opacity-0",
            )}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="mx-auto -mt-3 flex h-10 w-24 items-center justify-center @3xl:absolute @3xl:top-3 @3xl:right-3 @3xl:m-0 @3xl:size-11"
            >
              <span className="h-1 w-10 rounded-full bg-surface-sunken @3xl:hidden" />
              <X aria-hidden className="hidden size-5 @3xl:block" />
            </button>
            {sheet}
          </section>
        </>
      )}
    </div>
  );
}
