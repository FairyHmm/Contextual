import {
  MAX_GROUPS,
  measuresOf,
  type ChartSpec,
  type PlanSeries,
} from "../../core/findings/spec.ts";
import { columnLabel } from "../../core/results/labels.ts";
import {
  type Table,
  at,
  isNumeric,
  numCol,
  textCol,
} from "../../core/results/table.ts";
import { groupBy } from "../../core/stats/group.ts";
import {
  capGroups,
  groupRows,
  rowsWhere,
  sortedKeys,
} from "../../core/stats/query.ts";
import { type Agg, lcg } from "../../core/stats/stats.ts";

// The shared environment of the chart planner: rows, focus rows, group
// buckets, axis columns, category positions and a row-level view.

export interface Row {
  /** Row index in the source table. */
  readonly i: number;
  /** Series/method name: `series` when stacked, else `name`. */
  readonly m: string;
  readonly n: number;
  /** Session the row came from. */
  readonly s: string;
  /** Run number within the session, when logged. */
  readonly run: string;
  readonly tag: string;
  readonly v: (col: string) => number;
}

export interface Env {
  readonly spec: ChartSpec;
  readonly t: Table;
  readonly rows: readonly number[];
  readonly focus: Set<number>;
  readonly groups: readonly [string, number[]][];
  readonly X: readonly number[];
  readonly Y: readonly number[];
  readonly xCol: string;
  readonly yCol: string;
  readonly yCols: readonly string[];
  readonly cat: readonly string[] | null;
  readonly catAt: Map<string, number>;
  readonly rnd: () => number;
  readonly per: number;
  readonly ok: (i: number) => boolean;
  readonly notes: readonly string[];
  readonly rowList: readonly Row[];
}

/** What a mode builder returns; planner.ts fills the rest from the spec/env. */
export interface ModeResult {
  readonly series: readonly PlanSeries[];
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly xTicks?: readonly string[] | null;
  readonly yTicks?: readonly string[] | null;
  readonly indicators?: readonly string[] | null;
  readonly logX?: boolean;
  readonly logY?: boolean;
}

export type ModeBuilder = (e: Env) => ModeResult;

export const byMethod = (rows: readonly Row[]): [string, Row[]][] => [
  ...groupBy(rows, r => r.m),
];

/** The statistic chosen by a summarise step, or the chart default. */
export const statOf = (spec: ChartSpec): Agg => {
  const s = spec.steps.summarise?.stat;
  return s === undefined || s === "share" ? spec.agg : s;
};

function categoryOf(
  t: Table,
  rows: readonly number[],
  col: string,
): { labels: string[] | null; map: Map<string, number> } {
  const src = t.cols[col];
  if (src === undefined || src.length === 0 || isNumeric(src))
    return { labels: null, map: new Map() };
  const labels = sortedKeys([...new Set(rows.map(i => String(src[i] ?? "")))]);
  return { labels, map: new Map(labels.map((l, i) => [l, i])) };
}

function rowListOf(
  t: Table,
  indices: readonly number[],
  num: (col: string) => readonly number[],
): Row[] {
  const names = textCol(t, "series");
  const fallback = textCol(t, "name");
  const m = names.length > 0 ? names : fallback;
  const n = num("n");
  const session = textCol(t, "session");
  const id = textCol(t, "id");
  const tag = textCol(t, "tag");
  const run = textCol(t, "run");
  return indices.map(i => ({
    i,
    m: m[i] ?? "",
    n: n[i] ?? 0,
    s: session[i] ?? id[i]?.split("|")[0] ?? "",
    run: run[i] ?? "",
    tag: tag[i] ?? "",
    v: col => num(col)[i] ?? 0,
  }));
}

function stepNotes(
  spec: ChartSpec,
  t: Table,
  rows: readonly number[],
): string[] {
  const out: string[] = [];
  for (const f of spec.steps.keep ?? []) {
    if (f.op === "top" || f.op === "common") {
      const col = t.cols[f.col];
      const values = new Set<number>();
      for (const i of rows) values.add(Number(col?.[i]));
      out.push(
        `${columnLabel(f.col)} = ${[...values].join(", ")} (${f.op === "top" ? "largest" : "most methods"})`,
      );
    } else if (f.value !== "") {
      out.push(`${columnLabel(f.col)} ${f.op} ${f.value}`);
    }
  }
  return out;
}
export const groupColOf = (spec: ChartSpec, t?: Table): string => {
  for (const c of [spec.encode.color, spec.steps.group, spec.encode.detail]) {
    if (c === undefined || c === "") continue;
    if ((c === "name" || c === "run") && t?.cols["series"] !== undefined)
      return "series";
    return c;
  }
  return "";
};
export function createEnv(spec: ChartSpec, t: Table): Env {
  const cache = new Map<string, readonly number[]>();
  const num = (col: string): readonly number[] => {
    const hit = cache.get(col);
    if (hit !== undefined) return hit;
    const values = numCol(t, col);
    cache.set(col, values);
    return values;
  };
  const rows = rowsWhere(t, spec.steps.keep ?? []);
  const focus = new Set(rowsWhere(t, spec.focus));
  const allGroups = groupRows(t, rows, groupColOf(spec, t));
  const notes = stepNotes(spec, t, rows);
  const groups = capGroups(allGroups, focus, MAX_GROUPS);
  if (allGroups.length > MAX_GROUPS)
    notes.push(`${allGroups.length} groups, showing ${MAX_GROUPS}`);
  const xCol = spec.encode.x ?? "";
  const yCols = measuresOf(spec, false);
  const yCol = yCols[0] ?? "";
  const X = num(xCol);
  const Y = num(yCol);
  const { labels, map } = categoryOf(t, rows, xCol);
  const good = (v: number, log: boolean): boolean =>
    Number.isFinite(v) && (!log || v > 0);
  const xNum = xCol === "" || isNumeric(t.cols[xCol] ?? []);
  const yNum = yCol === "" || isNumeric(t.cols[yCol] ?? []);
  return {
    spec,
    t,
    rows,
    focus,
    groups,
    X,
    Y,
    xCol,
    yCol,
    yCols,
    cat: labels,
    catAt: map,
    rnd: lcg(),
    per: Math.max(200, Math.floor(spec.cap / Math.max(1, groups.length))),
    ok: i =>
      (!xNum || good(at(X, i), spec.logX)) &&
      (!yNum || good(at(Y, i), spec.logY)),
    notes,
    rowList: rowListOf(t, rows, num),
  };
}
