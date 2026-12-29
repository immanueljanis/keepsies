import { AppBar } from "./app-bar";
import { SideBar } from "./side-bar";
import type { Side } from "./sides";

/** Full screen everywhere. A menu on the left, a bar on top, or tabs at the bottom, by the room there is. */
export function AppFrame({ side = "buyer", children }: { side?: Side; children: React.ReactNode }) {
  return (
    <div className="group white-page relative isolate flex h-dvh flex-col overflow-hidden bg-surface-base [--menu:0px] lg:flex-row lg:[--menu:15.5rem]">
      <AppBar side={side} />
      <SideBar side={side} />
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}
