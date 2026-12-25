import type { ChartPlan, PlanSeries } from "./spec.ts";

// What a shaped chart makes visible: crossings, separation, jumps and
// clusters, computed over the keyed marks rather than raw rows.

const finite = (v: number | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v);

function valuesOf(s: PlanSeries): number[] {
  return s.marks.map(m => (finite(m.y) ? m.y : m.value)).filter(finite);
}

function medianOf(a: readonly number[]): number {
  if (a.length === 0) return Number.NaN;
  const s = [...a].sort((x, y) => x - y);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0
    ? ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2
    : (s[mid] ?? 0);
}

function addPairPoints(
  byX: Map<number, [number | undefined, number | undefined]>,
  s: PlanSeries,
  side: 0 | 1,
): void {
  for (const m of s.marks) {
    if (!finite(m.x) || !finite(m.y)) continue;
    const hit = byX.get(m.x) ?? [undefined, undefined];
    hit[side] = m.y;
    byX.set(m.x, hit);
  }
}

function pairFlips(a: PlanSeries, b: PlanSeries): number {
  const byX = new Map<number, [number | undefined, number | undefined]>();
  addPairPoints(byX, a, 0);
  addPairPoints(byX, b, 1);
  const xs = [...byX.keys()].sort((x, y) => x - y);
  let last = 0;
  let flips = 0;
  for (const x of xs) {
    const pair = byX.get(x);
    const va = pair?.[0];
    const vb = pair?.[1];
    if (va === undefined || vb === undefined || va === vb) continue;
    const sign = Math.sign(va - vb);
    if (last !== 0 && sign !== last) flips++;
    last = sign;
  }
  return flips;
}

/** Mean pairwise crossings of line-like series over shared x positions. */
export function crossings(series: readonly PlanSeries[]): number {
  const lines = series.filter(s => s.mark === "line" || s.mark === "area");
  let total = 0;
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i];
      const b = lines[j];
      if (a !== undefined && b !== undefined) total += pairFlips(a, b);
    }
  return total;
}

/** How far apart the series sit, relative to their pooled spread. */
export function separation(series: readonly PlanSeries[]): number {
  const meds = series.map(s => medianOf(valuesOf(s))).filter(finite);
  const all = series.flatMap(valuesOf);
  if (meds.length < 2 || all.length < 2) return 0;
  const spread = Math.max(...all) - Math.min(...all);
  if (!(spread > 0)) return 0;
  return (Math.max(...meds) - Math.min(...meds)) / spread;
}

/** Largest relative jump between neighbouring x points, on a 0..1 scale. */
export function jumps(series: readonly PlanSeries[]): number {
  let best = 0;
  for (const s of series) {
    if (s.marks.length < 2) continue;
    const pts = s.marks
      .filter(m => finite(m.x) && finite(m.y))
      .toSorted((a, b) => (a.x ?? 0) - (b.x ?? 0));
    const ys = pts.map(p => p.y ?? 0).filter(finite);
    if (ys.length < 2) continue;
    const span = Math.max(...ys) - Math.min(...ys) || 1;
    for (let i = 1; i < ys.length; i++) {
      const d = Math.abs((ys[i] ?? 0) - (ys[i - 1] ?? 0)) / span;
      if (d > best) best = d;
    }
  }
  return best;
}

/** Two-cluster split: log-distance between lower and upper halves (0 if one). */
export function twoClusters(series: readonly PlanSeries[]): number {
  const vals = series.flatMap(valuesOf).filter(v => v > 0);
  if (vals.length < 4) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const lo = medianOf(s.slice(0, mid));
  const hi = medianOf(s.slice(mid));
  if (!(lo > 0) || !(hi > 0)) return 0;
  return Math.log10(hi / lo);
}

/** A rough visible-interest score: higher means more shape in the picture. */
export function visibleScore(plan: ChartPlan): number {
  const marks = plan.series.reduce((n, s) => n + s.marks.length, 0);
  if (marks < 2) return -Infinity;
  const cross = Math.min(2, crossings(plan.series) * 0.25);
  const sep = Math.min(1.5, separation(plan.series) * 1.5);
  const jump = Math.min(1, jumps(plan.series) * 1.5);
  const clusters = Math.min(0.8, twoClusters(plan.series) * 0.5);
  const crowd = Math.max(0, plan.series.length - 8) * 0.15;
  return cross + sep + jump + clusters - crowd;
}

/** Keep only the useful pieces exported to callers. */
export const hasShape = (series: readonly PlanSeries[]): boolean =>
  series.some(s => s.marks.length >= 2);
