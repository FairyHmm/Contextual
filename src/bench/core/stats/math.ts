// Shared numeric primitives. Pure, dependency-free: the bench model and the
// explorer's view statistics both import these so one formula serves both.

export interface Point {
  x: number;
  y: number;
}

export const mean = (a: readonly number[]): number =>
  a.length === 0 ? Number.NaN : a.reduce((s, v) => s + v, 0) / a.length;

export const stdev = (a: readonly number[]): number => {
  const m = mean(a);
  return Math.sqrt(mean(a.map(v => (v - m) * (v - m))));
};

/** Linear-interpolated quantile, p in 0..1. */
export function quantile(a: readonly number[], p: number): number {
  if (a.length === 0) return Number.NaN;
  const s = Float64Array.from(a).sort();
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  const a0 = s[lo] ?? 0;
  const a1 = s[Math.min(lo + 1, s.length - 1)] ?? a0;
  return a0 + (a1 - a0) * (i - lo);
}

/**
 * Median: the middle sample, or the mean of the two middle for even counts. An
 * empty sample has no middle; the bench summary convention is 0.
 */
export const median = (a: readonly number[]): number =>
  a.length === 0 ? 0 : quantile(a, 0.5);

/** Same index rule as the harness: `floor(len * p)`, capped at the last. */
export const percentile = (a: readonly number[], p: number): number => {
  if (a.length === 0) return 0;
  const sorted = a.toSorted((x, y) => x - y);
  const at = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[at] ?? 0;
};

/** Pearson correlation over the common length. */
export function corr(a: readonly number[], b: readonly number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return Number.NaN;
  const sa = a.slice(0, n);
  const sb = b.slice(0, n);
  const ma = mean(sa);
  const mb = mean(sb);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = (sa[i] ?? 0) - ma;
    const y = (sb[i] ?? 0) - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return num / Math.sqrt(da * db || 1);
}
