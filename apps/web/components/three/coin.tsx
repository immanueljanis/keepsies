"use client";

import { useMemo } from "react";
import type { ThreeElements } from "@react-three/fiber";
import { CanvasTexture, LatheGeometry, SRGBColorSpace, Vector2 } from "three";
import { STELLAR_PATH, USDC_PATH } from "@/components/icons";
import type { Palette } from "./palette";

export type CoinKind = "XLM" | "USDC";

const look = (kind: CoinKind, p: Palette) =>
  ({
    XLM: { body: p.ink, mark: p.white },
    USDC: { body: p.usdc, mark: p.white },
  })[kind];

function draw(kind: CoinKind, p: Palette) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const { body, mark } = look(kind, p);
  c.fillStyle = body;
  c.fillRect(0, 0, size, size);
  c.fillStyle = mark;
  if (kind === "XLM") {
    c.translate(size * 0.26, size * 0.26);
    c.scale((size * 0.48) / 24, (size * 0.48) / 24);
    c.fill(new Path2D(STELLAR_PATH));
  } else {
    c.scale(size / 192, size / 192);
    c.translate(-1, -1);
    c.fill(new Path2D(USDC_PATH));
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Radius 1, lying flat, with a raised rim.
const profile = [
  [0, -0.11], [0.84, -0.11], [0.87, -0.14], [0.96, -0.14], [1, -0.1],
  [1, 0.1], [0.96, 0.14], [0.87, 0.14], [0.84, 0.11], [0, 0.11],
].map(([x, y]) => new Vector2(x, y));

const METAL = { roughness: 0.28, metalness: 0.35 };

interface Props {
  kind: CoinKind;
  colors: Palette;
}

export function Coin({ kind, colors, ...props }: Props & ThreeElements["group"]) {
  const body = useMemo(() => new LatheGeometry(profile, 64), []);
  const map = useMemo(() => draw(kind, colors), [kind, colors]);
  const { body: color } = look(kind, colors);
  return (
    <group {...props}>
      <mesh geometry={body} castShadow>
        <meshStandardMaterial color={color} {...METAL} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.112}>
        <circleGeometry args={[0.85, 48]} />
        <meshStandardMaterial map={map} {...METAL} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-y={-0.112}>
        <circleGeometry args={[0.85, 48]} />
        <meshStandardMaterial map={map} {...METAL} />
      </mesh>
    </group>
  );
}
