"use client";

import { useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { useInView } from "@/lib/use-in-view";
import { calm, damp } from "@/lib/motion";
import { palette, type Palette } from "./palette";
import { Studio } from "./studio";

/** How far the page around the picture has arrived, from 0 to 1, eased so a fast scroll stays soft. */
export function useArrival() {
  const eased = useRef(0);
  const canvas = useThree((s) => s.gl.domElement);
  return (dt: number) => {
    const goal = Number(canvas.closest<HTMLElement>("[data-page]")?.style.getPropertyValue("--p") || 0);
    eased.current = calm() ? goal : damp(eased.current, goal, 5, Math.min(dt, 0.05));
    return eased.current;
  };
}

/** Fits the picture to the space, and turns it a little towards the pointer. */
function Fit({ width, height, turn, children }: { width: number; height: number; turn: number; children: React.ReactNode }) {
  const { viewport } = useThree();
  const group = useRef<Group>(null);
  useFrame((state, dt) => {
    const x = calm() ? 0 : state.pointer.x;
    const y = calm() ? 0 : state.pointer.y;
    group.current!.rotation.y = damp(group.current!.rotation.y, turn + x * 0.16, 5, dt);
    group.current!.rotation.x = damp(group.current!.rotation.x, -y * 0.07, 5, dt);
  });
  return (
    <group ref={group} rotation-y={turn} scale={Math.min(viewport.width / width, viewport.height / height)}>
      {children}
    </group>
  );
}

interface Props {
  width: number;
  height: number;
  turn?: number;
  /** Camera height. Higher shows more of the tops. */
  above?: number;
  children: (colors: Palette) => React.ReactNode;
}

export function PageStage({ width, height, turn = 0, above = 2, children }: Props) {
  const [colors] = useState(palette);
  const box = useRef<HTMLDivElement>(null);
  const state = useInView(box, 0.05);
  return (
    <div ref={box} className="absolute inset-0">
      {state !== "waiting" && (
        <Canvas
          shadows
          dpr={[1, 1.75]}
          frameloop={state === "on" ? "always" : "never"}
          camera={{ position: [0, above, 14], fov: 28 }}
          onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
          style={{ touchAction: "pan-y" }}
        >
          <Studio />
          <Fit width={width} height={height} turn={turn}>{children(colors)}</Fit>
        </Canvas>
      )}
    </div>
  );
}
