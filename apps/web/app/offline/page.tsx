import { WifiOff } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export default function Page() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 p-6 text-center">
      <WifiOff aria-hidden className="size-10" strokeWidth={1.3} />
      <h1 className="text-3xl font-medium tracking-tight">You are offline</h1>
      <ButtonLink href="/home">Try again</ButtonLink>
    </main>
  );
}
