"use client";

import { RoundedBox } from "@react-three/drei";
import type { Group } from "three";

export const BARS = 26;
export const LONG = 8;
const PITCH = LONG / BARS;

/** World x for a share of the way along the chart. */
export const xAt = (t: number) => (t - 0.5) * LONG;

interface Props {
  color: (i: number) => string;
  z: number;
  /** One group per bar. Its height is its y scale. */
  heights: React.RefObject<(Group | null)[]>;
}

export function PriceBars({ color, z, heights }: Props) {
  return Array.from({ length: BARS }, (_, i) => (
    <group key={i} ref={(g) => { heights.current[i] = g; }} position={[xAt((i + 0.5) / BARS), 0, z]} scale-y={0.42}>
      <RoundedBox args={[PITCH * 0.84, 1, 1.1]} radius={0.055} smoothness={4} position-y={0.5} castShadow receiveShadow>
        <meshStandardMaterial color={color(i)} roughness={0.24} metalness={0.08} />
      </RoundedBox>
    </group>
  ));
}
