"use client";

import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { CameraOff } from "lucide-react";
import { ScanFrame } from "@/components/app/scan-frame";

export function Camera({ onRead }: { onRead: (text: string) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState(false);
  useEffect(() => {
    let stopped = false;
    const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, ariaLabel: "Camera view", className: "size-full object-cover" });
    frame.current!.append(video);
    const scanner = new QrScanner(video, ({ data }) => !stopped && onRead(data), { returnDetailedScanResult: true, maxScansPerSecond: 5 });
    scanner.setInversionMode("both");
    scanner.start().catch(() => {
      if (!stopped) setOff(true);
    });
    return () => {
      stopped = true;
      scanner.destroy();
      video.remove();
    };
  }, [onRead]);
  return (
    <ScanFrame>
      <div ref={frame} hidden={off} className="absolute inset-0" />
      {off && (
        <p role="alert" className="flex max-w-48 flex-col items-center gap-3 text-center text-base">
          <CameraOff aria-hidden className="size-8" strokeWidth={1.5} />
          Camera is off. Allow it, or paste the code.
        </p>
      )}
    </ScanFrame>
  );
}
