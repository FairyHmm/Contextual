import type { ExploreSession } from "../results/session.ts";
import { at, numCol, textCol } from "../results/table.ts";
import { groupBy } from "../stats/group.ts";
import { median } from "../stats/math.ts";

// Per-N curves from the per-run summary table: one value series per method.

/** Per method, per N, the values of a summary-table column (one per run). */
export function curves(
  s: ExploreSession,
  col: string,
): Map<string, Map<number, number[]>> {
  const name = textCol(s.cells, "name");
  const n = numCol(s.cells, "n");
  const v = numCol(s.cells, col);
  const rows = Array.from({ length: s.cells.n }, (_, i) => i);
  return new Map(
    [...groupBy(rows, i => name[i] ?? "")].map(([method, members]) => [
      method,
      new Map(
        [...groupBy(members, i => at(n, i))].map(([size, is]) => [
          size,
          is.map(i => at(v, i)),
        ]),
      ),
    ]),
  );
}

export const sortedNs = (m: Map<number, number[]>): number[] =>
  [...m.keys()].sort((a, b) => a - b);

export const curveMedian = (
  m: Map<number, number[]> | undefined,
  n: number,
): number => median(m?.get(n) ?? []);
