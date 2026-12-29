"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { clamp, mix } from "@/lib/motion";
import { Coin } from "./coin";
import { PageStage, useArrival } from "./page-stage";
import type { Palette } from "./palette";
import { BARS, LONG, PriceBars, xAt } from "./price-bars";

const TALL = 4;
const SIZE = 0.85;
/** Where the coin starts and stops, as a share of the way. */
const START = 0.12;
const END = 0.84;

/** The coin rolls down with the price. Bar heights are true to the two prices. */
function Slide({ from, to, colors }: { from: number; to: number; colors: Palette }) {
  const arrive = useArrival();
  const bars = useRef<(Group | null)[]>([]);
  const coin = useRef<Group>(null);
  // A black coin would vanish on the black page.
  const light = useMemo(() => ({ ...colors, ink: colors.white, white: colors.ink }), [colors]);

  useFrame((_, dt) => {
    const p = arrive(dt);
    const heightAt = (t: number) => {
      const way = clamp((t - START) / (END - START));
      return TALL * mix(1, to / from, way ** 0.8) + Math.sin(way * Math.PI * 4) * 0.13 * (1 - way);
    };
    bars.current.forEach((g, i) => g && (g.scale.y = heightAt((i + 0.5) / BARS)));
    const t = mix(START, END, p);
    const slope = (heightAt(t + 0.02) - heightAt(t - 0.02)) / (0.04 * LONG);
    const long = Math.hypot(1, slope);
    coin.current!.position.set(xAt(t) - (slope / long) * SIZE, heightAt(t) + SIZE / long + 0.03, 0);
    coin.current!.rotation.z = ((END - t) * LONG) / SIZE;
  });

  return (
    <group position-y={-2.9}>
      <PriceBars color={(i) => ((i + 0.5) / BARS < END ? colors.blue : colors.metalLight)} z={0} heights={bars} />
      <group ref={coin}>
        <Coin kind="XLM" colors={light} rotation-x={Math.PI / 2} scale={[SIZE, SIZE * 1.5, SIZE]} />
      </group>
    </group>
  );
}

export default function FallScene({ from, to }: { from: number; to: number }) {
  return (
    <PageStage width={9} height={6.9} turn={-0.3} above={2.6}>
      {(colors) => <Slide from={from} to={to} colors={colors} />}
    </PageStage>
  );
}
