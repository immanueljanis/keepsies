import { ExtrudeGeometry, Shape } from "three";

function round(path: Shape, size: number, r: number) {
  const h = size / 2;
  path.moveTo(-h + r, -h);
  path.lineTo(h - r, -h);
  path.quadraticCurveTo(h, -h, h, -h + r);
  path.lineTo(h, h - r);
  path.quadraticCurveTo(h, h, h - r, h);
  path.lineTo(-h + r, h);
  path.quadraticCurveTo(-h, h, -h, h - r);
  path.lineTo(-h, -h + r);
  path.quadraticCurveTo(-h, -h, -h + r, -h);
  return path;
}

/** A lying rounded slab. Its bottom sits at y 0. */
export function slab(size: number, height: number, radius: number) {
  const bevel = Math.min(0.05, height * 0.3);
  const shape = round(new Shape(), size - bevel * 2, radius);
  const geometry = new ExtrudeGeometry(shape, {
    depth: height - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, bevel, 0);
  return geometry;
}
