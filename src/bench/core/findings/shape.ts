import { mean, quantile } from "../stats/math.ts";

// Shape tests on a cell's frame times (in log10 ms unless noted).

export interface TwoStates {
  readonly lo: number;
  readonly hi: number;
  /** Share of frames in the slower state. */
  readonly slowShare: number;
  /** Slow / fast typical frame time. */
  readonly ratio: number;
}

/** 2-means in log space: is the cell split between a fast and a slow state? */
export function twoStates(lg: readonly number[]): TwoStates | null {
  let lo = quantile(lg, 0.1);
  let hi = quantile(lg, 0.9);
  let slow = 0;
  for (let it = 0; it < 30; it++) {
    const mid = (lo + hi) / 2;
    let sa = 0;
    let na = 0;
    let sb = 0;
    let nb = 0;
    for (const v of lg) {
      if (v < mid) {
        sa += v;
        na++;
      } else {
        sb += v;
        nb++;
      }
    }
    if (na === 0 || nb === 0) return null;
    const moved = Math.abs(sa / na - lo) + Math.abs(sb / nb - hi);
    lo = sa / na;
    hi = sb / nb;
    slow = nb;
    if (moved < 1e-9) break;
  }
  return { lo, hi, slowShare: slow / lg.length, ratio: 10 ** (hi - lo) };
}

/** True when the split is clean enough to call the cell bimodal. */
export const isBimodal = (t: TwoStates | null): boolean =>
  t !== null && t.ratio > 2.5 && t.slowShare > 0.12 && t.slowShare < 0.88;

const BINS = 70;

function smoothed(lg: readonly number[]): {
  h: number[];
  lo: number;
  hi: number;
  span: number;
} {
  // pad the range so a cluster at either extreme still lands in an interior bin
  const lo0 = Math.min(...lg);
  const hi0 = Math.max(...lg);
  const span = hi0 - lo0;
  const pad = span * 0.06;
  const lo = lo0 - pad;
  const hi = hi0 + pad;
  const raw = Array.from({ length: BINS }, () => 0);
  for (const v of lg) {
    const b = Math.min(BINS - 1, Math.floor(((v - lo) / (hi - lo)) * BINS));
    raw[b] = (raw[b] ?? 0) + 1;
  }
  const r = (i: number): number => raw[i] ?? 0;
  return {
    h: raw.map((v, i) => (2 * v + r(i - 1) + r(i + 1)) / 4),
    lo,
    hi,
    span,
  };
}

/** Bin indices of peaks that stand apart from the previous one by a real valley. */
function pickPeaks(h: readonly number[]): number[] {
  const H = (i: number): number => h[i] ?? 0;
  const top = Math.max(...h);
  const pk: number[] = [];
  for (let i = 2; i < h.length - 2; i++) {
    if (H(i) < H(i - 1) || H(i) < H(i + 1) || H(i) <= 0.22 * top) continue;
    const j = pk[pk.length - 1];
    if (j === undefined) {
      pk.push(i);
      continue;
    }
    if (i - j < 4) continue;
    const valley = Math.min(...h.slice(j, i + 1));
    if (valley <= 0.65 * Math.min(H(j), H(i))) pk.push(i);
    else if (H(i) > H(j)) pk[pk.length - 1] = i;
  }
  return pk;
}

/** Frame times (ms) at the centres of separate histogram peaks. */
export function peaksOf(lg: readonly number[]): number[] {
  const { h, lo, hi, span } = smoothed(lg);
  if (span < 0.4) return [];
  return pickPeaks(h).map(i => 10 ** (lo + ((i + 0.5) / BINS) * (hi - lo)));
}

/** Autocorrelation of a series at lags 1..maxLag. */
export function autocorr(x: readonly number[], maxLag: number): number[] {
  const m = mean(x);
  const den = x.reduce((a, v) => a + (v - m) ** 2, 0) || 1;
  const out: number[] = [];
  for (let k = 1; k <= maxLag; k++) {
    let sum = 0;
    for (let t = 0; t + k < x.length; t++)
      sum += ((x[t] ?? 0) - m) * ((x[t + k] ?? 0) - m);
    out.push(sum / den);
  }
  return out;
}

/** Local maxima of an autocorrelation above `min`, as {lag, v} (lag in frames). */
export function acfPeaks(
  ac: readonly number[],
  min: number,
): { lag: number; v: number }[] {
  const out: { lag: number; v: number }[] = [];
  for (let k = 3; k < ac.length - 1; k++) {
    const v = ac[k] ?? 0;
    if (v > (ac[k - 1] ?? 0) && v > (ac[k + 1] ?? 0) && v > min)
      out.push({ lag: k + 1, v });
  }
  return out;
}
