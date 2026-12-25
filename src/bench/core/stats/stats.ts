// View statistics the explorer's views, detectors and custom code share. Pure.
// Numeric primitives come from ./math.ts; these operations work on sample
// lists (aggregation, histograms, ECDF, deterministic sampling).

import { type Point, mean, median, quantile } from "./math.ts";

export const AGGS = ["median", "mean", "p95", "p99", "min", "max"] as const;
export type Agg = (typeof AGGS)[number];
export const STATS = [...AGGS, "share"] as const;
export type Stat = (typeof STATS)[number];

const AGG_FNS: Record<Agg, (a: readonly number[]) => number> = {
  median,
  mean,
  p95: a => quantile(a, 0.95),
  p99: a => quantile(a, 0.99),
  min: a => a.reduce((m, v) => Math.min(m, v), Number.POSITIVE_INFINITY),
  max: a => a.reduce((m, v) => Math.max(m, v), Number.NEGATIVE_INFINITY),
};

export const aggregate = (a: readonly number[], agg: Agg): number =>
  AGG_FNS[agg](a);

const zeros = (n: number): number[] => Array.from({ length: n }, () => 0);

/** Share of values per bin (equal width, or equal log width), at bin centres. */
export function histogram(
  values: readonly number[],
  bins: number,
  log: boolean,
): Point[] {
  const v = values.filter(x => Number.isFinite(x) && (!log || x > 0));
  if (v.length === 0) return [];
  const f = log ? Math.log : (x: number) => x;
  const g = log ? Math.exp : (x: number) => x;
  let lo = f(Math.min(...v));
  let hi = f(Math.max(...v));
  if (hi === lo) {
    lo -= 0.5;
    hi += 0.5;
  }
  const counts = zeros(bins);
  for (const x of v) {
    const b = Math.min(bins - 1, Math.floor(((f(x) - lo) / (hi - lo)) * bins));
    counts[b] = (counts[b] ?? 0) + 1;
  }
  return counts.map((c, b) => ({
    x: g(lo + ((b + 0.5) * (hi - lo)) / bins),
    y: c / v.length,
  }));
}

/** Empirical CDF as at most `maxPoints` step points. */
export function ecdf(values: readonly number[], maxPoints = 400): Point[] {
  const s = Float64Array.from(values.filter(Number.isFinite)).sort();
  if (s.length === 0) return [];
  const step = Math.max(1, Math.floor(s.length / maxPoints));
  const out: Point[] = [];
  for (let k = 0; k < s.length; k += step)
    out.push({ x: s[k] ?? 0, y: (k + 1) / s.length });
  out.push({ x: s[s.length - 1] ?? 0, y: 1 });
  return out;
}

/** A small deterministic generator (LCG), so sampling is repeatable. */
export function lcg(seed = 12345): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** At most `cap` of the rows, evenly strided with a little jitter. */
export function sampleRows(
  rows: readonly number[],
  cap: number,
  rnd: () => number,
): number[] {
  if (rows.length <= cap) return [...rows];
  const step = rows.length / cap;
  const out: number[] = [];
  for (let k = 0; k < cap; k++) {
    const at = Math.min(rows.length - 1, Math.floor(k * step + rnd() * step));
    const r = rows[at];
    if (r !== undefined) out.push(r);
  }
  return out;
}
