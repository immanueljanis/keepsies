import { AppBar } from "./app-bar";
import { SideBar } from "./side-bar";

/** Full screen everywhere. A menu on the left, a bar on top, or tabs at the bottom, by the room there is. */
export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="group white-page relative isolate flex h-dvh flex-col overflow-hidden bg-surface-base [--menu:0px] lg:flex-row lg:[--menu:14rem]">
      <AppBar />
      <SideBar />
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </div>
  );
}
