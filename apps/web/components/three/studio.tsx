"use client";

import { Environment, Lightformer } from "@react-three/drei";

/** Soft boxes built in code, so no lighting file is downloaded. */
export function Studio() {
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[-3, 11, 9]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-far={40}
        shadow-radius={6}
      />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={3} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer intensity={2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        <Lightformer intensity={1.4} position={[6, 1, 4]} rotation-y={-Math.PI / 2} scale={[3, 5, 1]} />
        <Lightformer intensity={1.2} position={[0, 0, 8]} scale={[6, 2, 1]} />
      </Environment>
    </>
  );
}
