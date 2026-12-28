"use client";

import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Problem } from "@/components/problem";

export function Camera({ onRead }: { onRead: (text: string) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let stopped = false;
    const video = Object.assign(document.createElement("video"), { width: 320, height: 320, muted: true, playsInline: true, ariaLabel: "Camera view" });
    frame.current!.append(video);
    const scanner = new QrScanner(video, ({ data }) => !stopped && onRead(data), { returnDetailedScanResult: true, maxScansPerSecond: 5 });
    scanner.setInversionMode("both");
    scanner.start().catch(() => {
      if (!stopped) setProblem("The camera is off or not allowed. Allow it in your browser, or paste the address below.");
    });
    return () => {
      stopped = true;
      scanner.destroy();
      video.remove();
    };
  }, [onRead]);
  return (
    <>
      <div ref={frame} hidden={problem !== null} />
      <Problem text={problem} />
    </>
  );
}
