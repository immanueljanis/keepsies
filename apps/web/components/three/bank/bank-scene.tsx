"use client";

import { useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Camera, type Group } from "three";
import { calm, damp } from "@/lib/motion";
import { useInView } from "@/lib/use-in-view";
import { palette } from "../palette";
import { Studio } from "../studio";
import { CashMachine } from "./cash-machine";
import type { CoinSet } from "./flying-coins";

/** Space kept above and below the picture, in pixels. */
const ROOM = 20;
/** The machine with a stack of coins on each side, in scene units. */
const WIDE = 9;
const TALL = 4.4;
const point = new Vector3();

interface Props extends Omit<CoinSet, "colors"> {
  /** What the note says. */
  paid: string;
}

/** Size and height that make the picture fill the free space exactly, as the camera sees it. */
function fit(camera: Camera, screen: number, widest: number) {
  const seen = (y: number, z: number) => ((1 - point.set(0, y, z).project(camera).y) / 2) * screen;
  const bottom = screen - ROOM;
  let scale = widest;
  let y = 0;
  for (let i = 0; i < 8; i++) {
    const perUnit = seen(-1, 0) - seen(0, 0);
    y += (seen(y, 1.3 * scale) - bottom) / perUnit;
    const tall = bottom - seen(y + TALL * scale, -scale);
    scale = Math.min(widest, (scale * (bottom - ROOM)) / tall);
  }
  return { scale, y };
}

function Stage(props: Props) {
  const [colors] = useState(palette);
  const { width } = useThree((s) => s.viewport);
  const group = useRef<Group>(null);
  useFrame(({ pointer, camera, size }, dt) => {
    const place = fit(camera, size.height, width / WIDE);
    group.current!.scale.setScalar(place.scale);
    group.current!.position.y = place.y;
    const x = calm() ? 0 : pointer.x;
    group.current!.rotation.y = damp(group.current!.rotation.y, -0.1 + x * 0.14, 4, dt);
  });
  return (
    <group ref={group}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 30]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
      <CashMachine {...props} colors={colors} />
    </group>
  );
}

export default function BankScene(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const state = useInView(box);
  return (
    <div ref={box} className="size-full">
      {state !== "waiting" && (
        <Canvas
          shadows
          dpr={[1, 1.75]}
          frameloop={state === "on" ? "always" : "never"}
          camera={{ position: [0, 3, 18], fov: 28 }}
          onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
          style={{ touchAction: "pan-y" }}
        >
          <Studio />
          <Stage {...props} />
        </Canvas>
      )}
    </div>
  );
}
