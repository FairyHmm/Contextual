import { median } from "./math.ts";

// Shared comparison steps: summarise rows by key, take a ratio to a baseline,
// and measure the growth exponent between two points.

/** Groups items by key and summarises one or several numeric values. */
export function summariseBy<T, K>(
  items: readonly T[],
  key: (item: T) => K,
  value: (item: T) => number,
  summary?: (values: readonly number[]) => number,
): Map<K, number>;
export function summariseBy<T, K>(
  items: readonly T[],
  key: (item: T) => K,
  values: readonly ((item: T) => number)[],
  summary?: (values: readonly number[]) => number,
): Map<K, number[]>;
export function summariseBy<T, K>(
  items: readonly T[],
  key: (item: T) => K,
  value: ((item: T) => number) | readonly ((item: T) => number)[],
  summary: (values: readonly number[]) => number = median,
): Map<K, number | number[]> {
  const cols = typeof value === "function" ? [value] : [...value];
  const groups = new Map<K, number[][]>();
  for (const item of items) {
    const k = key(item);
    let bucket = groups.get(k);
    if (bucket === undefined) {
      bucket = cols.map(() => []);
      groups.set(k, bucket);
    }
    cols.forEach((pick, j) => bucket?.[j]?.push(pick(item)));
  }
  const out = new Map<K, number | number[]>();
  for (const [k, buckets] of groups) {
    const sums = buckets.map(b => summary(b));
    out.set(k, cols.length === 1 ? (sums[0] ?? Number.NaN) : sums);
  }
  return out;
}

/** Value relative to a baseline; null when the baseline is missing. */
export function relativeTo(
  value: number,
  baseline: number | undefined,
): number | null {
  return baseline === undefined ? null : value / baseline;
}

/**
 * Growth exponent between two [N, value] points: log(value ratio) / log(N
 * ratio).
 */
export function growth(
  from: readonly [number, number],
  to: readonly [number, number],
): number {
  return Math.log(to[1] / from[1]) / Math.log(to[0] / from[0]);
}
