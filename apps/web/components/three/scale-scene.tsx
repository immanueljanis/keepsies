"use client";

import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Group, LatheGeometry, Vector2 } from "three";
import { useInView } from "@/lib/use-in-view";
import { calm, clamp, damp } from "@/lib/motion";
import { Coin, type CoinKind } from "./coin";
import { palette, type Palette } from "./palette";
import { Studio } from "./studio";

const ARM = 2.25;
const COIN = 0.62;
const THICK = COIN * 0.29;
const MOST = 12;

type Props = { keep: number; sell: number };

const lathe = (points: number[][]) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 72);

/** One coin per dollar. The last coin is as thick as the cents left over. */
function Stack({ kind, dollars, colors }: { kind: CoinKind; dollars: number; colors: Palette }) {
  const coins = useRef<(Group | null)[]>([]);
  const amount = useRef(calm() ? dollars : 0);
  useFrame((_, dt) => {
    amount.current = damp(amount.current, dollars, 5, dt);
    let y = 0.1;
    coins.current.forEach((g, i) => {
      if (!g) return;
      const full = clamp(amount.current - i);
      g.visible = full > 0.03;
      g.scale.set(COIN, COIN * full, COIN);
      // A new coin falls the last bit of the way onto the pile.
      g.position.set(Math.sin(i * 2.4) * 0.035, y + (THICK * full) / 2 + (clamp(dollars - i) - full) * 0.6, Math.cos(i * 1.7) * 0.035);
      g.rotation.y = i * 0.7;
      y += THICK * full;
    });
  });
  return Array.from({ length: MOST }, (_, i) => (
    <group key={i} ref={(g) => { coins.current[i] = g; }}>
      <Coin kind={kind} colors={colors} />
    </group>
  ));
}

function Scale({ keep, sell, colors }: Props & { colors: Palette }) {
  const { viewport, gl } = useThree();
  const all = useRef<Group>(null);
  const beam = useRef<Group>(null);
  const pans = useRef<(Group | null)[]>([]);
  const lean = useRef({ angle: 0, speed: 0 });
  const turn = useRef({ held: false, x: 0, goal: 0 });
  const plate = useMemo(() => lathe([[0, 0], [0.7, 0], [0.98, 0.09], [1.02, 0.09], [1.02, 0.04], [0.74, -0.07], [0, -0.07]].reverse()), []);
  const foot = useMemo(() => lathe([[0, 0], [1.25, 0], [1.3, 0.05], [1.3, 0.14], [1.2, 0.2], [0.42, 0.3], [0.2, 0.55], [0, 0.55]]), []);

  useFrame((state, raw) => {
    const dt = Math.min(raw, 0.033);
    const goal = clamp((keep - sell) / 4.5, -1, 1) * 0.24;
    const l = lean.current;
    if (calm()) l.angle = goal;
    else {
      l.speed += ((goal - l.angle) * 42 - l.speed * 3.4) * dt;
      l.angle += l.speed * dt;
    }
    beam.current!.rotation.z = l.angle;
    pans.current.forEach((g, i) => {
      const side = i ? 1 : -1;
      g?.position.set(side * ARM * Math.cos(l.angle), side * ARM * Math.sin(l.angle), 0);
    });
    const t = turn.current;
    if (!t.held) t.goal = damp(t.goal, 0, 1.4, dt);
    all.current!.rotation.y = damp(all.current!.rotation.y, -0.32 + t.goal + (calm() ? 0 : state.pointer.x * 0.14), 7, dt);
  });

  const push = (side: number) => (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    lean.current.speed += -side * 1.9;
  };
  const grab = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      (e.target as Element).setPointerCapture(e.pointerId);
      turn.current.held = true;
      turn.current.x = e.clientX;
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!turn.current.held) return;
      turn.current.goal = clamp(turn.current.goal + (e.clientX - turn.current.x) * 0.009, -1.4, 1.4);
      turn.current.x = e.clientX;
    },
    onPointerUp: () => { turn.current.held = false; },
    onPointerCancel: () => { turn.current.held = false; },
    onPointerOver: () => { gl.domElement.style.cursor = "grab"; },
    onPointerOut: () => { gl.domElement.style.cursor = ""; },
  };
  const metal = <meshStandardMaterial color={colors.metal} roughness={0.32} metalness={0.55} />;

  return (
    <group scale={Math.min(1.12, viewport.width / 7)} position-y={-0.55}>
      <mesh rotation-x={-Math.PI / 2} position-y={-2.02} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
      <group ref={all} {...grab}>
        <mesh geometry={foot} position-y={-2} castShadow receiveShadow>{metal}</mesh>
        <mesh position-y={-0.85} castShadow>
          <cylinderGeometry args={[0.1, 0.17, 1.7, 40]} />
          {metal}
        </mesh>
        <group ref={beam}>
          <mesh rotation-z={Math.PI / 2} castShadow>
            <capsuleGeometry args={[0.085, ARM * 2, 12, 32]} />
            {metal}
          </mesh>
        </group>
        <mesh rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.42, 48]} />
          {metal}
        </mesh>
        <mesh rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.21, 0.21, 0.48, 48]} />
          <meshStandardMaterial color={colors.blue} roughness={0.25} metalness={0.2} />
        </mesh>
        {[-1, 1].map((side, i) => (
          <group key={side} ref={(g) => { pans.current[i] = g; }} onClick={push(side)}>
            <mesh position-y={0.22} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 0.44, 24]} />
              {metal}
            </mesh>
            <mesh>
              <sphereGeometry args={[0.15, 32, 24]} />
              {metal}
            </mesh>
            <group position-y={0.48}>
              <mesh geometry={plate} castShadow receiveShadow>{metal}</mesh>
              <Stack kind={i ? "USDC" : "XLM"} dollars={i ? sell : keep} colors={colors} />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

export default function ScaleScene(props: Props) {
  const [colors] = useState(palette);
  const box = useRef<HTMLDivElement>(null);
  const state = useInView(box, 0.15);
  return (
    <div ref={box} className="size-full">
      {state !== "waiting" && (
        <Canvas
          shadows
          dpr={[1, 1.75]}
          frameloop={state === "on" ? "always" : "never"}
          camera={{ position: [0, 3.4, 12.4], fov: 30 }}
          onCreated={({ camera }) => camera.lookAt(0, 0.1, 0)}
          style={{ touchAction: "pan-y" }}
        >
          <Studio />
          <Scale {...props} colors={colors} />
        </Canvas>
      )}
    </div>
  );
}
