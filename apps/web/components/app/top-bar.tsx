import { ChevronLeft } from "lucide-react";
import { IconLink } from "@/components/ui/icon-link";
import { cn } from "@/lib/utils";

const wide = "@3xl:flex @3xl:min-h-12 @3xl:items-center @3xl:text-4xl @3xl:tracking-tighter";

/** The title of a screen. With room for the menu there is no way back to show, so every title starts at the same edge. */
export function TopBar({ title, back = "/home" }: { title: string; back?: string | null }) {
  if (!back) return <h1 className={cn("flex min-h-12 items-center text-4xl font-medium tracking-tighter", wide)}>{title}</h1>;
  return (
    <>
      <div className="@3xl:hidden">
        <IconLink href={back} label="Back">
          <ChevronLeft />
        </IconLink>
      </div>
      <h1 className={cn("mr-12 flex-1 text-center text-lg font-medium tracking-tight @3xl:mr-0 @3xl:text-left", wide)}>{title}</h1>
    </>
  );
}
