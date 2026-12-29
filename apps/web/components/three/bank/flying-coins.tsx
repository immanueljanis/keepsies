"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CatmullRomCurve3, Vector3, type Group } from "three";
import { calm, clamp, mix, smooth } from "@/lib/motion";
import { Coin } from "../coin";
import type { Palette } from "../palette";

type Spot = [number, number, number];
export interface CoinSet {
  /** How many coins there are, and how many of them are inside. */
  total: number;
  inside: number;
  onPick: (isInside: boolean) => void;
  colors: Palette;
}
interface Props extends CoinSet {
  /** Where the nth locked coin rests, lying flat. */
  seat: (n: number) => Spot;
  /** Points a coin passes on its way in. */
  via: Spot[];
  /** Coin size once locked, and how thick it is drawn there. */
  size: number;
  thick?: number;
}

const LOOSE = 0.7;
const THICK = 1.2;

/** The rest wait in a stack on each side. The next one to go in lies on top. */
function home(i: number, total: number): Spot {
  const below = Math.floor((total - 1 - i) / 2);
  return [i % 2 ? 3.5 : -3.5, 0.14 * LOOSE * THICK * (below * 2 + 1), 0.4];
}

export function FlyingCoins({ total, inside, onPick, colors, seat, via, size, thick = 1 }: Props) {
  const canvas = useThree((s) => s.gl.domElement);
  const groups = useRef<(Group | null)[]>([]);
  const way = useRef<number[]>([]);
  const seats = useRef<Vector3[]>([]);
  const homes = useRef<Vector3[]>([]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    groups.current.forEach((g, i) => {
      if (!g) return;
      const goal = i < inside ? 1 : 0;
      const was = way.current[i] ?? 0;
      way.current[i] = calm() ? goal : clamp(was + Math.sign(goal - was) * dt * 1.25);
      const t = smooth(way.current[i]);
      const start = (homes.current[i] ??= new Vector3(...home(i, total)));
      const rest = (seats.current[i] ??= new Vector3(...seat(i)));
      if (!t) g.position.copy(start);
      else if (t === 1) g.position.copy(rest);
      else g.position.copy(new CatmullRomCurve3([start, ...via.map((v) => new Vector3(...v)), rest]).getPoint(t));
      const scale = mix(LOOSE, size, t);
      g.scale.set(scale, scale * mix(THICK, thick, t), scale);
      g.rotation.set(Math.sin(t * Math.PI) * 1.2, 0, 0);
    });
  });

  return Array.from({ length: total }, (_, i) => (
    <group
      key={i}
      ref={(g) => { groups.current[i] = g; }}
      onClick={(e) => { e.stopPropagation(); onPick(i < inside); }}
      onPointerOver={() => { canvas.style.cursor = "pointer"; }}
      onPointerOut={() => { canvas.style.cursor = ""; }}
    >
      <Coin kind="XLM" colors={colors} />
    </group>
  ));
}
