"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { clamp, mix, smooth } from "@/lib/motion";
import { Coin } from "./coin";
import { PageStage, useArrival } from "./page-stage";
import type { Palette } from "./palette";
import { BARS, LONG, PriceBars, xAt } from "./price-bars";

const FLOOR = 0.42;
const RISE = 3.5;
const BIG = 0.95;
const SMALL = 0.62;
const LANE = 0.85;
/** Where the coins stop, as a share of the way. */
const END = 0.87;

/** The price line: up overall, with the small dips a price has. */
const climb = (t: number) => RISE * (t ** 1.5 + Math.sin(t * Math.PI * 5) * 0.045 * (1 - t * 0.7));

/** Two coins leave together. The kept one rides the price up, the sold one stays flat. */
function Race({ colors }: { colors: Palette }) {
  const arrive = useArrival();
  const price = useRef<(Group | null)[]>([]);
  const flat = useRef<(Group | null)[]>([]);
  const kept = useRef<Group>(null);
  const sold = useRef<Group>(null);

  useFrame((_, dt) => {
    const p = arrive(dt);
    // Bars rise from left to right, just ahead of the coin.
    const heightAt = (t: number) => FLOOR + climb(t) * smooth(clamp(p * 2 - t));
    price.current.forEach((g, i) => g && (g.scale.y = heightAt((i + 0.5) / BARS)));
    const t = mix(0.1, END, p);
    const slope = (heightAt(t + 0.02) - heightAt(t - 0.02)) / (0.04 * LONG);
    const long = Math.hypot(1, slope);
    const left = (END - t) * LONG;
    kept.current!.position.set(xAt(t) - (slope / long) * BIG, heightAt(t) + BIG / long + 0.03, -LANE);
    kept.current!.rotation.z = left / BIG;
    sold.current!.position.set(xAt(t), FLOOR + SMALL, LANE);
    sold.current!.rotation.z = left / SMALL;
  });

  return (
    <group position-y={-2.7}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial opacity={0.14} />
      </mesh>
      <PriceBars color={() => colors.blue} z={-LANE} heights={price} />
      <PriceBars color={() => colors.sunken} z={LANE} heights={flat} />
      <group ref={kept}>
        <Coin kind="XLM" colors={colors} rotation-x={Math.PI / 2} scale={[BIG, BIG * 1.5, BIG]} />
      </group>
      <group ref={sold}>
        <Coin kind="USDC" colors={colors} rotation-x={Math.PI / 2} scale={[SMALL, SMALL * 1.5, SMALL]} />
      </group>
    </group>
  );
}

export default function GrowthScene() {
  return (
    <PageStage width={9} height={6.9} turn={-0.3} above={2.6}>
      {(colors) => <Race colors={colors} />}
    </PageStage>
  );
}
