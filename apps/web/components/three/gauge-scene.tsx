"use client";

import { useMemo, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Color, type Group, type MeshStandardMaterial } from "three";
import { clamp, damp, mix } from "@/lib/motion";
import { PageStage, useArrival } from "./page-stage";
import type { Palette } from "./palette";

const BLOCKS = 31;
const RADIUS = 3;
const angleAt = (share: number) => Math.PI * (1 - share);

/** A dial of solid blocks. They light up as you owe a bigger share of what is locked. */
function Dial({ from, warn, colors }: { from: number; warn: number; colors: Palette }) {
  const arrive = useArrival();
  const blocks = useRef<(MeshStandardMaterial | null)[]>([]);
  const lifts = useRef<(Group | null)[]>([]);
  const needle = useRef<Group>(null);
  const tones = useMemo(() => ({ on: new Color(colors.blue), off: new Color(colors.metalLight) }), [colors]);
  const limit = Math.round(warn * (BLOCKS - 1));

  useFrame((_, dt) => {
    const share = mix(from, warn, arrive(dt));
    needle.current!.rotation.z = angleAt(share) - Math.PI / 2;
    for (let i = 0; i < BLOCKS; i++) {
      const lit = clamp(share * (BLOCKS - 1) - i + 1);
      const lift = lifts.current[i];
      if (lift) lift.position.z = damp(lift.position.z, lit * 0.28, 9, dt);
      if (i !== limit) blocks.current[i]?.color.lerpColors(tones.off, tones.on, lit);
    }
  });

  return (
    <group position-y={-1.75}>
      {Array.from({ length: BLOCKS }, (_, i) => {
        const angle = angleAt(i / (BLOCKS - 1));
        const mark = i === limit;
        const reach = RADIUS + (mark ? 0.14 : 0);
        return (
          <group key={i} position={[Math.cos(angle) * reach, Math.sin(angle) * reach, 0]} rotation-z={angle - Math.PI / 2}>
            <group ref={(g) => { lifts.current[i] = g; }}>
              <RoundedBox args={[0.22, mark ? 1.18 : 0.9, 0.55]} radius={0.09} smoothness={4}>
                <meshStandardMaterial
                  ref={(m) => { blocks.current[i] = m; }}
                  color={mark ? colors.white : colors.metalLight}
                  roughness={0.28}
                  metalness={0.15}
                />
              </RoundedBox>
            </group>
          </group>
        );
      })}
      <group ref={needle} position-z={0.35}>
        <mesh position-y={1.02}>
          <cylinderGeometry args={[0.025, 0.1, 2.05, 24]} />
          <meshStandardMaterial color={colors.white} roughness={0.25} />
        </mesh>
      </group>
      <mesh rotation-x={Math.PI / 2} position-z={0.35}>
        <cylinderGeometry args={[0.36, 0.42, 0.4, 48]} />
        <meshStandardMaterial color={colors.metalLight} roughness={0.25} metalness={0.6} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={0.5}>
        <cylinderGeometry args={[0.17, 0.17, 0.2, 40]} />
        <meshStandardMaterial color={colors.blue} roughness={0.25} />
      </mesh>
    </group>
  );
}

export default function GaugeScene({ from, warn }: { from: number; warn: number }) {
  return (
    <PageStage width={7.8} height={5.5} turn={-0.2} above={1.5}>
      {(colors) => <Dial from={from} warn={warn} colors={colors} />}
    </PageStage>
  );
}
