// The bench charts' visual language: dark page, project palette, monospace
// labels. One palette for every chart, so a method keeps its colour.

import { familyOf } from "../../core/results/labels.ts";

export const PALETTE = {
  /** Series colours, in assignment order. */
  series: [
    "#e06c75",
    "#61afef",
    "#98c379",
    "#e5c07b",
    "#c678dd",
    "#56b6c2",
    "#d19a66",
    "#abb2bf",
  ],
  grid: "#2a2e3d",
  tick: "#9aa",
  label: "#cfd3e6",
  threshold: "#e06c75",
} as const;

/** The colour of the i-th series. */
export const colorFor = (i: number): string =>
  PALETTE.series[i % PALETTE.series.length] ?? PALETTE.series[0];

/** One hue per family, as in the reports; members differ in lightness. */
const HUES: Readonly<Record<string, number>> = {
  "2d": 120,
  bitmaprenderer: 180,
  webgl: 45,
  webgl2: 18,
  webgpu: 285,
  html: 210,
  "svg-many": 330,
  "svg-path": 255,
};
const seen = new Map<string, string[]>();
const paletteFor = (name: string): string => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE.series[h % PALETTE.series.length] ?? "#ccc";
};
export const colorOf = (name: string): string => {
  const family = familyOf(name);
  if (!(family in HUES)) return paletteFor(name);
  const members = seen.get(family) ?? [];
  if (!members.includes(name)) members.push(name);
  seen.set(family, members);
  const lightness = 48 + ((members.indexOf(name) * 11) % 33);
  return `hsl(${HUES[family] ?? 0}, 65%, ${lightness}%)`;
};

/** Log axes hug the data instead of rounding out to whole decades. */
const oneDigit = (v: number, round: (x: number) => number): number => {
  const unit = 10 ** Math.floor(Math.log10(v));
  return round(v / unit) * unit;
};
export const FIT_LOG = {
  min: (e: { min: number }): number => oneDigit(e.min / 1.05, Math.floor),
  max: (e: { max: number }): number => oneDigit(e.max * 1.05, Math.ceil),
};

/** Text colour for axes and legends. */
export const INK = { color: PALETTE.label } as const;

/** Subtle grid lines shared by all cartesian axes. */
export const GRID_LINE = { lineStyle: { color: PALETTE.grid } } as const;

/** ECharts text style for axis titles and tick labels. */
export const AXIS_TEXT = {
  color: PALETTE.tick,
  fontFamily: "monospace",
} as const;

/** ECharts legend text style. */
export const LEGEND_TEXT = {
  color: PALETTE.label,
  fontFamily: "monospace",
} as const;
