import type { ExploreSession } from "../results/session.ts";
import { isNumeric, type Table } from "../results/table.ts";
import { markDef, type SlotKey } from "./marks.ts";
import { DEFAULT_SPEC, type ChartSpec, type MarkKind } from "./spec.ts";

// Column profiles and slot filling helpers for candidate generation.

export interface Col {
  readonly name: string;
  readonly numeric: boolean;
  readonly distinct: number;
  readonly monotone: boolean;
}
export interface Candidate {
  readonly mark: MarkKind;
  readonly spec: ChartSpec;
}

const SAMPLE = 3000;
const NON_MEASURE = new Set(["run", "cap-hz", "window-s", "count"]);
const SHARES = new Set(["jsShare", "browserShare"]);

function scanCol(
  tables: readonly Table[],
  name: string,
  numeric: boolean,
): { distinct: number; monotone: boolean } {
  const seen = new Set<string>();
  let inc = 0;
  let dec = 0;
  let pairs = 0;
  let prev: number | undefined;
  for (const t of tables) {
    const col = t.cols[name];
    if (col === undefined) continue;
    const step = Math.max(1, Math.ceil(t.n / SAMPLE));
    for (let i = 0; i < t.n; i += step) {
      const v = col[i];
      if (v === undefined) continue;
      if (seen.size < 500) seen.add(String(v));
      if (!numeric) continue;
      const num = Number(v);
      if (prev !== undefined) {
        pairs++;
        if (num >= prev) inc++;
        if (num <= prev) dec++;
      }
      prev = num;
    }
  }
  return {
    distinct: seen.size,
    monotone: pairs > 4 && Math.max(inc, dec) / pairs > 0.9,
  };
}

export function colsOf(
  sessions: readonly ExploreSession[],
  table: "cells" | "frames",
): Col[] {
  const tables = sessions.map(s => s[table]).filter(t => t.n > 0);
  if (tables.length === 0) return [];
  const names = new Set(tables.flatMap(t => Object.keys(t.cols)));
  return [...names].map(name => {
    const numeric = tables.some(t => {
      const col = t.cols[name];
      return col !== undefined && isNumeric(col);
    });
    return { name, numeric, ...scanCol(tables, name, numeric) };
  });
}

export const numCols = (c: readonly Col[]): Col[] =>
  c.filter(x => x.numeric && x.distinct > 1);
export const catCols = (c: readonly Col[]): Col[] =>
  c.filter(x => !x.numeric && x.distinct > 1);

export function pickX(c: readonly Col[]): Col | undefined {
  const n = c.find(x => x.name === "n" && x.distinct > 1);
  if (n !== undefined) return n;
  const low = numCols(c)
    .filter(
      x => !NON_MEASURE.has(x.name) && x.distinct >= 2 && x.distinct <= 12,
    )
    .toSorted((a, b) => a.distinct - b.distinct);
  const cats = catCols(c)
    .filter(x => x.distinct <= 24)
    .toSorted((a, b) => a.distinct - b.distinct);
  return low[0] ?? cats.find(x => x.name !== "name") ?? cats[0];
}

export function pickY(c: readonly Col[]): Col | undefined {
  const varying = numCols(c).filter(
    x => x.distinct >= 2 && !x.monotone && !NON_MEASURE.has(x.name),
  );
  const measures = varying.filter(x => !SHARES.has(x.name));
  const preferred = measures.find(x =>
    ["frame", "interval", "frame-mean", "frame-p95"].includes(x.name),
  );
  const byDistinct = (a: Col, b: Col): number => b.distinct - a.distinct;
  return (
    preferred ??
    measures.toSorted(byDistinct)[0] ??
    varying.toSorted(byDistinct)[0]
  );
}

export function pickCat(c: readonly Col[], max = 24): Col | undefined {
  const cats = catCols(c).filter(x => x.distinct >= 2 && x.distinct <= max);
  const byDistinct = (a: Col, b: Col): number => b.distinct - a.distinct;
  return (
    cats.find(x => x.name === "name") ??
    cats
      .filter(x => x.name !== "session" && x.name !== "tag")
      .toSorted(byDistinct)[0] ??
    cats.toSorted(byDistinct)[0]
  );
}

export const blank = {
  x: "",
  y: "",
  color: "",
  shade: "",
  size: "",
  shape: "",
  detail: "",
  split: "",
  panels: "",
  source: "",
  target: "",
};

export const hasSlot = (mark: MarkKind, key: SlotKey): boolean =>
  markDef(mark).slots.some(s => s.key === key);

export function baseSpecFor(
  mark: MarkKind,
  sessions: readonly string[],
  patch: Partial<ChartSpec>,
): ChartSpec {
  const def = markDef(mark);
  return {
    ...DEFAULT_SPEC,
    sessions,
    form: mark,
    title: def.title,
    mark,
    layout: def.layout,
    encode: { ...blank },
    steps: { compare: "none" },
    focus: [],
    ...patch,
  };
}

/** Keep the base candidate, then try one category in colour or in panels. */
export function withCategory(
  mark: MarkKind,
  spec: ChartSpec,
  cat: Col | undefined,
): Candidate[] {
  const out: Candidate[] = [{ mark, spec }];
  if (cat === undefined) return out;
  if (mark === "radar")
    return [
      { mark, spec: { ...spec, encode: { ...spec.encode, color: cat.name } } },
    ];
  const strong = (spec.encode.color ?? "") !== "";
  const canPanels = hasSlot(mark, "panels");
  if (cat.distinct > 8 && canPanels)
    return [
      {
        mark,
        spec: {
          ...spec,
          encode: {
            ...spec.encode,
            color: strong ? "" : (spec.encode.color ?? ""),
            panels: cat.name,
          },
        },
      },
    ];
  if (!strong && hasSlot(mark, "color"))
    out.push({
      mark,
      spec: { ...spec, encode: { ...spec.encode, color: cat.name } },
    });
  if (canPanels && (spec.encode.panels ?? "") === "")
    out.push({
      mark,
      spec: {
        ...spec,
        encode: { ...spec.encode, color: "", panels: cat.name },
      },
    });
  return out;
}
