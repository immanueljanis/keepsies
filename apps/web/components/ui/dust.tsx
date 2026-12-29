"use client";

import { useEffect, useRef } from "react";
import { calm, clamp, smooth } from "@/lib/motion";

const SWEEP_MS = 750;
/** On a fresh page the grains lie still this long before the text shows. */
const FIRST_MS = 450;
/** Width of the edge where text and grains trade places. The mask in app.css uses the same share. */
const EDGE = 0.25;
/** Grains for each square of the text height, so a phone and a wide window look equally dense. */
const DENSITY = 190;
/** Room around the text for grains in flight, as a share of its height. Matches the canvas in app.css. */
const ROOM = 0.5;
const TURN = Math.PI * 2;

const grain = () => ({
  x: Math.random(),
  y: 0.05 + Math.random() * 0.9,
  size: 0.011 + Math.random() * 0.02,
  phase: Math.random() * TURN,
  drift: (Math.random() - 0.5) * 0.00006,
  awayX: 0.1 + Math.random() * 0.4,
  awayY: (Math.random() - 0.5) * 1.1,
});

/** Turns text into slow glittering grains and back. A fresh page starts as grains, so the text forms in front of you. */
export function Dust({ on, children }: { on: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const grains = useRef<ReturnType<typeof grain>[]>([]);
  const part = useRef(1);
  const fresh = useRef(true);

  useEffect(() => {
    const [paper, holder] = [canvas.current!, box.current!];
    const pen = paper.getContext("2d")!;
    const still = calm();
    const goal = on ? 1 : 0;
    let frame = 0;
    let last = performance.now() + (fresh.current ? FIRST_MS : 0);
    if (still) part.current = goal;

    const draw = (now: number) => {
      const step = Math.max(0, now - last) / SWEEP_MS;
      last = Math.max(last, now);
      if (step > 0) fresh.current = false;
      part.current = on ? Math.min(1, part.current + step) : Math.max(0, part.current - step);
      const swept = smooth(clamp(part.current));
      holder.style.setProperty("--dust", String(swept));

      const { clientWidth, clientHeight } = paper;
      const scale = window.devicePixelRatio || 1;
      const [wide, tall] = [Math.round(clientWidth * scale), Math.round(clientHeight * scale)];
      if (paper.width !== wide || paper.height !== tall) [paper.width, paper.height] = [wide, tall];
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, clientWidth, clientHeight);
      const height = clientHeight / (1 + ROOM * 2);
      const width = clientWidth - height * ROOM * 2;
      if (width > 0) {
        const count = Math.round((width / height) * DENSITY);
        while (grains.current.length < count) grains.current.push(grain());
        pen.fillStyle = getComputedStyle(paper).color;
        for (const { x, y, size, phase, drift, awayX, awayY } of grains.current.slice(0, count)) {
          const at = still ? x : (((x + drift * now) % 1) + 1) % 1;
          const here = clamp((swept * (1 + EDGE) - at) / EDGE);
          if (here === 0) continue;
          const away = (1 - here) ** 2;
          pen.globalAlpha = here * (0.25 + 0.75 * Math.abs(Math.sin(now / 700 + phase)));
          pen.beginPath();
          pen.arc((ROOM + away * awayX) * height + at * width, (ROOM + y + away * awayY) * height, size * height, 0, TURN);
          pen.fill();
        }
      }
      if (part.current !== goal || (on && !still)) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());

    const watcher = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      draw(performance.now());
    });
    watcher.observe(paper);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [on]);

  return (
    <span ref={box} className="relative inline-block" style={{ "--dust": 1 } as React.CSSProperties}>
      <span aria-hidden={on} className={on ? "dust-text select-none" : "dust-text"}>
        {children}
      </span>
      <canvas ref={canvas} aria-hidden className="dust-grains" />
    </span>
  );
}
