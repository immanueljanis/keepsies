"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, DoubleSide, PlaneGeometry, SRGBColorSpace, type Group } from "three";
import { STELLAR_PATH } from "@/components/icons";
import { calm, clamp, mix, smooth } from "@/lib/motion";
import { Coin } from "./coin";
import { PageStage, useArrival } from "./page-stage";
import type { Palette } from "./palette";
import { slab } from "./shapes";

const WIDE = 5;
const TALL = 2.4;
const NOTES = [
  { value: 1, x: -0.35, y: 1.45, z: -0.7, tilt: 0.2 },
  { value: 5, x: 0.05, y: 0.35, z: 0, tilt: 0.02 },
  { value: 10, x: 0.35, y: -0.85, z: 0.7, tilt: -0.16 },
];

const paperOf = (value: number, p: Palette) =>
  value === 1 ? { paper: p.white, print: p.blue } : value === 5 ? { paper: p.blueLight, print: p.ink } : { paper: p.ink, print: p.white };

/** Our own play money, with the fine woven lines that printed notes have. */
function print(value: number, colors: Palette) {
  const w = 1280;
  const h = Math.round((w * TALL) / WIDE);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  const { paper, print: ink } = paperOf(value, colors);
  const font = getComputedStyle(document.body).fontFamily;
  c.beginPath();
  c.roundRect(0, 0, w, h, 56);
  c.fillStyle = paper;
  c.fill();
  c.clip();
  c.strokeStyle = c.fillStyle = ink;

  c.lineWidth = 1.6;
  c.globalAlpha = 0.3;
  for (let line = 0; line < 22; line++) {
    c.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = h / 2 + Math.sin(x * 0.009 + line * 0.29) * (h * 0.36) * Math.cos(line * 0.21 + x * 0.0016);
      if (x) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  }

  // The seal: a rosette with the Stellar mark in the middle.
  const seal = { x: w * 0.74, y: h / 2, r: h * 0.33 };
  c.globalAlpha = 1;
  c.fillStyle = paper;
  c.beginPath();
  c.arc(seal.x, seal.y, seal.r * 1.08, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 2;
  c.globalAlpha = 0.75;
  for (let ring = 0; ring < 7; ring++) {
    c.beginPath();
    for (let i = 0; i <= 360; i++) {
      const a = (i / 180) * Math.PI;
      const r = seal.r * (0.86 + 0.13 * Math.sin(a * 14 + ring * 0.9));
      c.lineTo(seal.x + Math.cos(a) * r, seal.y + Math.sin(a) * r);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
  c.fillStyle = ink;
  c.beginPath();
  c.arc(seal.x, seal.y, seal.r * 0.66, 0, Math.PI * 2);
  c.fill();
  c.save();
  const mark = seal.r * 0.86;
  c.translate(seal.x - mark / 2, seal.y - mark / 2);
  c.scale(mark / 24, mark / 24);
  c.fillStyle = paper;
  c.fill(new Path2D(STELLAR_PATH));
  c.restore();

  c.textBaseline = "middle";
  c.lineWidth = 26;
  c.lineJoin = "round";
  c.strokeStyle = paper;
  c.font = `600 ${h * 0.5}px ${font}`;
  c.strokeText(`$${value}`, w * 0.07, h * 0.54);
  c.fillText(`$${value}`, w * 0.07, h * 0.54);
  c.font = `600 ${h * 0.1}px ${font}`;
  c.strokeText("Keepsies", w * 0.075, h * 0.16);
  c.fillText("Keepsies", w * 0.075, h * 0.16);
  c.textAlign = "right";
  c.strokeText(`$${value}`, w * 0.955, h * 0.12);
  c.fillText(`$${value}`, w * 0.955, h * 0.12);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function Note({ value, index, colors }: { value: number; index: number; colors: Palette }) {
  const map = useMemo(() => print(value, colors), [value, colors]);
  const sheet = useMemo(() => new PlaneGeometry(WIDE, TALL, 36, 6), []);
  useFrame(({ clock }) => {
    const time = calm() ? 0 : clock.elapsedTime;
    const at = sheet.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const y = at.getY(i);
      at.setZ(i, Math.sin(x * 0.95 + index * 1.3 + time * 0.8) * 0.17 + Math.sin(x * 0.5 - y * 0.6 + time * 0.55) * 0.09);
    }
    at.needsUpdate = true;
    sheet.computeVertexNormals();
  });
  return (
    <mesh geometry={sheet} castShadow receiveShadow>
      <meshStandardMaterial map={map} alphaTest={0.5} side={DoubleSide} roughness={0.55} />
    </mesh>
  );
}

function Padlock({ colors }: { colors: Palette }) {
  const body = useMemo(() => slab(1.7, 0.62, 0.36), []);
  const steel = <meshStandardMaterial color={colors.metal} roughness={0.2} metalness={0.75} />;
  return (
    <group>
      <mesh geometry={body} rotation-x={Math.PI / 2} position-z={-0.31} castShadow>
        <meshStandardMaterial color={colors.white} roughness={0.25} />
      </mesh>
      <mesh position-y={1.12} castShadow>
        <torusGeometry args={[0.5, 0.13, 24, 48, Math.PI]} />
        {steel}
      </mesh>
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, 0.95, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.4, 24]} />
          {steel}
        </mesh>
      ))}
      <Coin kind="XLM" colors={colors} rotation-x={Math.PI / 2} position-z={0.34} scale={0.56} />
    </group>
  );
}

function Cash({ colors }: { colors: Palette }) {
  const arrive = useArrival();
  const notes = useRef<(Group | null)[]>([]);
  const lock = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const p = arrive(dt);
    const time = calm() ? 0 : clock.elapsedTime;
    notes.current.forEach((g, i) => {
      const { x, y, z, tilt } = NOTES[i];
      const open = smooth(clamp(p * 1.5 - i * 0.18));
      g?.position.set(mix(0, x, open), mix(-0.6 + i * 0.05, y, open) + Math.sin(time * 0.9 + i) * 0.05, z * mix(0.25, 1, open));
      g?.rotation.set(-0.1, 0, tilt * open);
    });
    const drop = smooth(clamp(p * 2.4 - 1.2));
    lock.current!.position.set(-1.95, mix(4.4, -1.95, drop) + Math.sin(time * 0.9 + 4) * 0.04, 1.7);
    lock.current!.rotation.set(0.05, 0.3 + (1 - drop) * 3, -0.12);
  });
  return (
    <group position={[0.25, 0.25, 0]}>
      {NOTES.map(({ value }, i) => (
        <group key={value} ref={(g) => { notes.current[i] = g; }}>
          <Note value={value} index={i} colors={colors} />
        </group>
      ))}
      <group ref={lock}>
        <Padlock colors={colors} />
      </group>
    </group>
  );
}

export default function CashScene() {
  return (
    <PageStage width={8} height={6.9} turn={-0.26} above={1}>
      {(colors) => <Cash colors={colors} />}
    </PageStage>
  );
}
