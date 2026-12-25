import type { ChannelValue, ChartMark } from "../../core/findings/spec.ts";
import { shortLabel } from "../../core/results/labels.ts";
import { at, isNumeric, numCol, textCol } from "../../core/results/table.ts";
import { type Filter, eq, sortedKeys } from "../../core/stats/query.ts";
import { aggregate, type Stat } from "../../core/stats/stats.ts";
import type { Env, Row } from "./env.ts";
import { groupColOf } from "./env.ts";
import { ch, cv, mark, num } from "./marks.ts";

// Row preparation for the grouped pipeline: series buckets, x buckets and
// per-bucket summarising. All data shaping happens here, not in marks.

export interface SeriesRows {
  readonly key: string;
  readonly name: string;
  readonly rows: readonly Row[];
  readonly measure: string;
  readonly colorValue: string;
}

export interface XAxis {
  readonly isCat: boolean;
  readonly labels: string[] | null;
  readonly index: Map<string, number>;
}

export function xAxisOf(e: Env): XAxis {
  const col = e.xCol;
  const isCat = col !== "" && !isNumeric(e.t.cols[col] ?? []);
  if (!isCat) return { isCat, labels: null, index: new Map() };
  const xs = textCol(e.t, col);
  const labels = sortedKeys([...new Set(e.rowList.map(r => xs[r.i] ?? ""))]);
  return {
    isCat,
    labels,
    index: new Map(labels.map((l, i) => [l, i])),
  };
}

export function measureList(e: Env): string[] {
  const m = e.spec.steps.summarise?.measure;
  if (m !== undefined) {
    const list = typeof m === "string" ? (m === "" ? [] : [m]) : [...m];
    if (list.length > 0) return list;
  }
  return [...e.yCols];
}

const seriesName = (
  key: string,
  col: string,
  measure: string,
  multi: boolean,
): string => {
  if (multi)
    return col === "" ? shortLabel(measure) : `${shortLabel(measure)} · ${key}`;
  return col === "" ? "all" : key;
};

const seriesKey = (key: string, measure: string, multi: boolean): string =>
  multi ? `${measure}|${key}` : key === "" ? "all" : key;

export function seriesRows(e: Env, measures: readonly string[]): SeriesRows[] {
  const col = groupColOf(e.spec, e.t);
  const src = col === "" ? [] : textCol(e.t, col);
  const groups = new Map<string, Row[]>();
  for (const r of e.rowList) {
    const g = col === "" ? "" : (src[r.i] ?? "");
    const a = groups.get(g) ?? [];
    a.push(r);
    groups.set(g, a);
  }
  const keys = col === "" ? [""] : sortedKeys([...groups.keys()]);
  const multi = measures.length > 1;
  return keys.flatMap(key => {
    const rows = groups.get(key) ?? [];
    return measures.map(measure => ({
      key: seriesKey(key, measure, multi),
      name: seriesName(key, col, measure, multi),
      rows,
      measure,
      colorValue: key,
    }));
  });
}

export function xKeyOf(e: Env, r: Row, x: XAxis): string {
  if (x.isCat) return textCol(e.t, e.xCol)[r.i] ?? "";
  return String(at(numCol(e.t, e.xCol), r.i));
}

export function xPosOf(x: XAxis, key: string): number {
  return x.isCat ? (x.index.get(key) ?? 0) : Number(key);
}

/** Totals per x bucket, for the share statistic. */
export function totalsByX(e: Env, x: XAxis): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of e.rowList) {
    const k = xKeyOf(e, r, x);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

const pointValue = (
  rows: readonly Row[],
  measure: string,
  stat: Stat,
  k: string,
  totals: Map<string, number>,
): number => {
  if (stat === "share") return rows.length / Math.max(1, totals.get(k) ?? 1);
  const vals = rows.map(r => r.v(measure)).filter(Number.isFinite);
  return vals.length === 0 ? Number.NaN : aggregate(vals, stat);
};

const shadeReader = (
  e: Env,
): { col: string; at: (i: number) => string | number | undefined } => {
  const col = e.spec.encode.shade ?? "";
  const src = col === "" ? [] : (e.t.cols[col] ?? []);
  return {
    col,
    at: i => {
      if (col === "") return undefined;
      const v = src[i];
      return typeof v === "number" ? v : (v ?? "");
    },
  };
};

export function rawPoints(
  e: Env,
  s: SeriesRows,
  x: XAxis,
  stat: Stat,
  totals: Map<string, number>,
): ChartMark[] {
  const byX = new Map<string, Row[]>();
  for (const r of s.rows) {
    const k = xKeyOf(e, r, x);
    if (k === "NaN") continue;
    const a = byX.get(k) ?? [];
    a.push(r);
    byX.set(k, a);
  }
  const keys = x.isCat
    ? sortedKeys([...byX.keys()])
    : [...byX.keys()].sort((a, b) => Number(a) - Number(b));
  const groupCol = groupColOf(e.spec, e.t);
  const shade = shadeReader(e);
  return keys.map(k => {
    const rows = byX.get(k) ?? [];
    const value = pointValue(rows, s.measure, stat, k, totals);
    const filters: Filter[] = [];
    if (groupCol !== "" && s.colorValue !== "")
      filters.push(eq(groupCol, s.colorValue));
    if (e.xCol !== "") filters.push(eq(e.xCol, k));
    const shadeValue = shade.at(rows[0]?.i ?? -1);
    const channels: Record<string, ChannelValue> = {
      x: cv(e.xCol, x.isCat ? k : Number(k)),
      y: ch(value, num(value)),
    };
    if (s.colorValue !== "") channels["group"] = cv(groupCol, s.colorValue);
    if (shadeValue !== undefined) channels["shade"] = cv(shade.col, shadeValue);
    return mark(
      `${s.key}|${k}`,
      s.key,
      rows.some(r => e.focus.has(r.i)),
      {
        x: xPosOf(x, k),
        y: value,
        ...(shadeValue === undefined ? {} : { colorKey: String(shadeValue) }),
        channels,
        ...(filters.length === 0 ? {} : { filters }),
      },
    );
  });
}

export function baselineMap(
  e: Env,
  measure: string,
  x: XAxis,
  stat: Stat,
): Map<string, number> {
  const base = e.spec.steps.baseline ?? "";
  const by = new Map<string, number[]>();
  if (stat === "share") return new Map();
  for (const r of e.rowList) {
    if (base === "" || !(r.m === base || r.m.startsWith(`${base} · `)))
      continue;
    const key = `${r.s}|${r.run}|${xKeyOf(e, r, x)}`;
    const a = by.get(key) ?? [];
    a.push(r.v(measure));
    by.set(key, a);
  }
  return new Map([...by].map(([k, vals]) => [k, aggregate(vals, stat)]));
}
