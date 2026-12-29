import { ExtrudeGeometry, Path, Shape } from "three";

function rounded<T extends Path>(path: T, w: number, h: number, r: number, y = 0) {
  path.moveTo(-w / 2 + r, y - h / 2);
  path.lineTo(w / 2 - r, y - h / 2);
  path.absarc(w / 2 - r, y - h / 2 + r, r, -Math.PI / 2, 0, false);
  path.lineTo(w / 2, y + h / 2 - r);
  path.absarc(w / 2 - r, y + h / 2 - r, r, 0, Math.PI / 2, false);
  path.lineTo(-w / 2 + r, y + h / 2);
  path.absarc(-w / 2 + r, y + h / 2 - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(-w / 2, y - h / 2 + r);
  path.absarc(-w / 2 + r, y - h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** A rounded block with a rounded opening through it. Its front face sits at z = depth / 2. */
export function hollow(size: [w: number, h: number, r: number], hole: [w: number, h: number, r: number, y?: number], depth: number) {
  const bevel = 0.1;
  const shape = rounded(new Shape(), size[0] - bevel * 2, size[1] - bevel * 2, size[2]);
  shape.holes.push(rounded(new Path(), hole[0] + bevel * 2, hole[1] + bevel * 2, hole[2] + bevel, hole[3]));
  return new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 32,
  }).translate(0, 0, -depth / 2 + bevel);
}
