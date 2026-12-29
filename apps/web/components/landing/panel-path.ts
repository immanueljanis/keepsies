type Area = { left: number; top: number; right: number; bottom: number; tabWidth: number; tabHeight: number };

/** A rounded panel with a soft tab rising from the middle of its top edge. The tab can sink to nothing. */
export function panelPath({ left, top, right, bottom, tabWidth, tabHeight }: Area, r: number) {
  const mid = (left + right) / 2;
  const a = mid - tabWidth / 2;
  const b = mid + tabWidth / 2;
  // Narrow screens have less room beside the tab, so its shoulders get steeper.
  const slope = Math.max(0, Math.min(64, (right - left - tabWidth) / 2 - r));
  const up = top - tabHeight;
  const n = (...values: number[]) => values.map((v) => v.toFixed(1)).join(" ");
  return [
    `M${n(left, top + r)}Q${n(left, top, left + r, top)}`,
    `L${n(a - slope, top)}C${n(a - slope * 0.45, top, a - slope * 0.55, up, a, up)}`,
    `L${n(b, up)}C${n(b + slope * 0.55, up, b + slope * 0.45, top, b + slope, top)}`,
    `L${n(right - r, top)}Q${n(right, top, right, top + r)}`,
    `L${n(right, bottom - r)}Q${n(right, bottom, right - r, bottom)}`,
    `L${n(left + r, bottom)}Q${n(left, bottom, left, bottom - r)}Z`,
  ].join("");
}
