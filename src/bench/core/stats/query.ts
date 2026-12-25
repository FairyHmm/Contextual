import { type Cell, type Table, isNumeric } from "../results/table.ts";
import { groupBy } from "./group.ts";

// Row selection for the explorer: filters and grouping over a Table.

export const OPS = [
  "=",
  "≠",
  "<",
  "≤",
  ">",
  "≥",
  "matches",
  "in",
  "top",
  "common",
] as const;
export type Op = (typeof OPS)[number];

export const eq = (col: string, value: string): Filter => ({
  col,
  op: "=",
  value,
});

export interface Filter {
  readonly col: string;
  readonly op: Op;
  readonly value: string;
}

type Test = (v: Cell) => boolean;
type Build = (f: Filter, num: boolean) => Test;

const NEVER = /(?!)/;
const regexOf = (src: string): RegExp => {
  try {
    return new RegExp(src, "i");
  } catch {
    return NEVER;
  }
};

/** Sign of (cell − rhs): numeric when the column is numeric, else by text. */
function order(v: Cell, rhs: string, num: boolean): number {
  if (num) return Number(v) - Number(rhs);
  const s = String(v);
  if (s === rhs) return 0;
  return s < rhs ? -1 : 1;
}

const byOrder =
  (test: (d: number) => boolean): Build =>
  (f, num) =>
  v =>
    test(order(v, f.value, num));

const BUILD = {
  top: () => () => true,
  common: () => () => true,
  "=": byOrder(d => d === 0),
  "≠": byOrder(d => d !== 0),
  "<": byOrder(d => d < 0),
  "≤": byOrder(d => d <= 0),
  ">": byOrder(d => d > 0),
  "≥": byOrder(d => d >= 0),
  matches: f => {
    const rx = regexOf(f.value);
    return v => rx.test(String(v));
  },
  in: f => {
    const set = new Set(f.value.split(",").map(s => s.trim()));
    return v => set.has(String(v));
  },
} satisfies Record<Op, Build>;

/**
 * Indices of rows passing every filter; unknown columns and empty values are
 * ignored.
 */
function keepExtreme(
  t: Table,
  rows: number[],
  colName: string,
  common: boolean,
): number[] {
  const col = t.cols[colName];
  if (col === undefined || rows.length === 0) return rows;
  const score = new Map<string, Set<unknown>>();
  for (const i of rows) {
    const key = String(col[i] ?? "");
    const set = score.get(key) ?? new Set<unknown>();
    if (common) set.add(t.cols["series"]?.[i] ?? t.cols["name"]?.[i] ?? i);
    score.set(key, set);
  }
  const ranked = [...score.entries()].sort((a, b) => {
    const diff = common
      ? b[1].size - a[1].size || Number(b[0]) - Number(a[0])
      : Number(b[0]) - Number(a[0]);
    return Number.isFinite(diff) ? diff : b[0].localeCompare(a[0]);
  });
  const keep = ranked[0]?.[0];
  return keep === undefined
    ? rows
    : rows.filter(i => String(col[i] ?? "") === keep);
}

/**
 * Rows passing every filter; unknown columns and empty values are ignored.
 * `top` keeps the largest value; `common` the value with most distinct series.
 */
export function rowsWhere(t: Table, filters: readonly Filter[]): number[] {
  let rows = Array.from({ length: t.n }, (_, i) => i);
  for (const f of filters) {
    const col = t.cols[f.col];
    if (col === undefined) continue;
    if (f.op === "top" || f.op === "common") {
      rows = keepExtreme(t, rows, f.col, f.op === "common");
      continue;
    }
    if (f.value === "") continue;
    const test = BUILD[f.op](f, isNumeric(col));
    rows = rows.filter(i => {
      const v = col[i];
      return v !== undefined && test(v);
    });
  }
  return rows;
}

/** Keys numeric when they all look numeric, else alphabetical. */
export function sortedKeys(keys: readonly string[]): string[] {
  const numeric = keys.every(k => k !== "" && Number.isFinite(Number(k)));
  return [...keys].sort((a, b) =>
    numeric ? Number(a) - Number(b) : a.localeCompare(b),
  );
}

/** Limits groups while keeping every group that holds a focused row. */
export function capGroups(
  groups: readonly [string, number[]][],
  focus: ReadonlySet<number>,
  max: number,
): [string, number[]][] {
  if (groups.length <= max) return [...groups];
  const hit = groups.filter(([, rows]) => rows.some(i => focus.has(i)));
  const rest = groups.filter(g => !hit.includes(g));
  return [...hit, ...rest].slice(0, max);
}

/**
 * Splits rows by a column's value. Keys sort numerically when they all look
 * numeric, else alphabetically. An empty column name groups everything.
 */
export function groupRows(
  t: Table,
  rows: readonly number[],
  col: string,
): [string, number[]][] {
  const src = t.cols[col];
  if (col === "" || src === undefined) return [["all", [...rows]]];

  const m = groupBy(rows, i => String(src[i] ?? ""));
  return sortedKeys([...m.keys()]).map(k => [k, m.get(k) ?? []]);
}
