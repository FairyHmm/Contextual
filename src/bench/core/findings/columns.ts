import type { ExploreSession } from "../results/session.ts";
import { type Cell, type Table, rowOf } from "../results/table.ts";
import {
  type ColumnDef,
  type CustomDefs,
  columnId,
  removeDef,
  replaceDef,
} from "./definitions.ts";
import { compileFn } from "./sandbox.ts";

// User columns: one JS expression over a row `r`, evaluated as a derived
// column on each session table.

/** `return (expr)` over a row `r`; a runtime error in a row gives NaN. */
export function compileColumn(expr: string): (r: Record<string, Cell>) => Cell {
  const fn = compileFn(["r"], `return (${expr});`);
  return r => {
    try {
      const v = fn(r);
      return typeof v === "number" || typeof v === "string" ? v : Number.NaN;
    } catch {
      return Number.NaN;
    }
  };
}

/** Adds or replaces a column definition after checking its expression. */
export function saveColumn(
  defs: CustomDefs,
  table: ColumnDef["table"],
  name: string,
  expr: string,
): CustomDefs {
  compileColumn(expr);
  const def: ColumnDef = { id: columnId(table, name), table, name, expr };
  return { ...defs, columns: replaceDef(defs.columns, def) };
}

export function removeColumn(defs: CustomDefs, id: string): CustomDefs {
  return { ...defs, columns: removeDef(defs.columns, id) };
}

function addColumns(t: Table, defs: readonly ColumnDef[]): Table {
  if (defs.length === 0) return t;
  // Same table+name replaces the previous definition, so only one column is
  // pushed per row.
  const byName = new Map<string, ColumnDef>();
  for (const d of defs) byName.set(d.name, d);
  const fns = [...byName.values()].map(d => ({
    name: d.name,
    fn: compileColumn(d.expr),
  }));
  const extra: Record<string, Cell[]> = {};
  for (const f of fns) extra[f.name] = [];
  for (let i = 0; i < t.n; i++) {
    const r = rowOf(t, i);
    for (const f of fns) {
      const v = f.fn(r);
      extra[f.name]?.push(v);
      r[f.name] = v;
    }
  }
  return { n: t.n, cols: { ...t.cols, ...extra } };
}

/** The session with every custom column that targets one of its tables added. */
export function applyColumns(
  s: ExploreSession,
  defs: readonly ColumnDef[],
): ExploreSession {
  return {
    ...s,
    cells: addColumns(
      s.cells,
      defs.filter(d => d.table === "cells"),
    ),
    frames: addColumns(
      s.frames,
      defs.filter(d => d.table === "frames"),
    ),
  };
}
