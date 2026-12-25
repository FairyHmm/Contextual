/** Items bucketed by key, buckets in first-seen order. */
export function groupBy<T, K>(
  items: Iterable<T>,
  key: (item: T) => K,
): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const bucket = out.get(k);
    if (bucket === undefined) out.set(k, [item]);
    else bucket.push(item);
  }
  return out;
}

/** Time of a frame not spent in our own JS. */
export const browserTime = (interval: number, js: number): number =>
  Math.max(0, interval - js);
