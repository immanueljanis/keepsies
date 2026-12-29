"use client";

import { useEffect, useMemo, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, SRGBColorSpace, type Group } from "three";
import { calm, damp } from "@/lib/motion";
import type { Palette } from "../palette";
import { FlyingCoins, type CoinSet } from "./flying-coins";
import { hollow } from "./hollow";

const MID = 2.15;
const NOTE = { wide: 2.5, tall: 1.5 };

/** Your coins stay in the window. The dollars you spent have already come out in front. */
export function CashMachine({ paid, ...props }: CoinSet & { paid: string }) {
  const { colors, inside } = props;
  const body = useMemo(() => hollow([4.4, 3.9, 0.55], [3.4, 1.5, 0.3, 0.75], 2.2), []);
  const shake = useRef<Group>(null);
  const jolt = useRef(0);
  useEffect(() => { jolt.current = 1; }, [inside]);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    jolt.current = damp(jolt.current, 0, 3, dt);
    shake.current!.rotation.z = calm() ? 0 : Math.sin(clock.elapsedTime * 45) * 0.012 * jolt.current;
  });

  const dark = <meshStandardMaterial color={colors.ink} roughness={0.3} metalness={0.3} />;
  return (
    <>
      <group ref={shake}>
        <group position-y={MID}>
          <mesh geometry={body} castShadow receiveShadow>
            <meshStandardMaterial color={colors.white} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.75, -0.8]}>
            <planeGeometry args={[3.6, 1.7]} />
            <meshStandardMaterial color={colors.blueMid} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.75, 0.98]} raycast={() => null} renderOrder={5}>
            <planeGeometry args={[3.5, 1.6]} />
            <meshPhysicalMaterial color={colors.blueLight} roughness={0.05} clearcoat={1} transparent opacity={0.14} depthWrite={false} />
          </mesh>
          <RoundedBox args={[2.1, 0.22, 1]} radius={0.1} smoothness={5} position={[0, 2, 0.2]} castShadow>{dark}</RoundedBox>
          <RoundedBox args={[3, 0.34, 0.2]} radius={0.09} smoothness={5} position={[0, -0.55, 1.12]}>{dark}</RoundedBox>
          <group position={[0, -0.55, 1.24]} rotation-x={-0.42}>
            <group position-y={-NOTE.tall / 2}>
              <Note text={paid} colors={colors} />
            </group>
          </group>
        </group>
        <RoundedBox args={[4.7, 0.3, 2.5]} radius={0.12} smoothness={5} position-y={0.15} castShadow>{dark}</RoundedBox>
      </group>
      <FlyingCoins
        {...props}
        size={0.52}
        thick={1.5}
        via={[[0, 5.4, 1], [0, 4.2, 0.2]]}
        seat={(n) => [((n % 3) - 1) * 1.1, MID + 0.11 + Math.floor(n / 3) * 0.22, 0.2]}
      />
    </>
  );
}

function Note({ text, colors }: { text: string; colors: Palette }) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 600;
    const c = canvas.getContext("2d")!;
    c.fillStyle = colors.blueLight;
    c.fillRect(0, 0, 1000, 600);
    c.strokeStyle = c.fillStyle = colors.ink;
    c.globalAlpha = 0.22;
    c.lineWidth = 1.6;
    for (let line = 0; line < 20; line++) {
      c.beginPath();
      for (let x = 0; x <= 1000; x += 8) c.lineTo(x, 300 + Math.sin(x * 0.011 + line * 0.3) * 215 * Math.cos(line * 0.21 + x * 0.0016));
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineWidth = 8;
    c.beginPath();
    c.roundRect(34, 34, 932, 532, 36);
    c.stroke();
    const font = getComputedStyle(document.body).fontFamily;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `600 230px ${font}`;
    c.strokeStyle = colors.blueLight;
    c.lineWidth = 26;
    c.lineJoin = "round";
    c.strokeText(text, 500, 330, 860);
    c.fillText(text, 500, 330, 860);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [text, colors]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh castShadow>
      <planeGeometry args={[NOTE.wide, NOTE.tall]} />
      <meshStandardMaterial map={map} side={DoubleSide} roughness={0.6} />
    </mesh>
  );
}
