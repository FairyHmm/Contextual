import { isRecord } from "../results/guard.ts";

// User extensions: definition shapes kept in browser storage and exportable
// as JSON. Columns are JS expressions over one row `r`; detectors are function
// bodies `(ctx, h) => Suggestion[]`; plots are `(t, rows, spec, h) => Plan`.

export interface ColumnDef {
  readonly id: string;
  readonly table: "cells" | "frames";
  readonly name: string;
  readonly expr: string;
}
export interface CodeDef {
  readonly id: string;
  readonly title: string;
  readonly code: string;
}
export interface CustomDefs {
  readonly columns: readonly ColumnDef[];
  readonly detectors: readonly CodeDef[];
  readonly plots: readonly CodeDef[];
}

export const EMPTY_DEFS: CustomDefs = { columns: [], detectors: [], plots: [] };
/** Non-string values validate to ""; used by definitions and user output. */
export const str = (x: unknown): string => (typeof x === "string" ? x : "");

const records = (raw: Record<string, unknown>, key: string) => {
  const v = raw[key];
  return Array.isArray(v) ? v.filter(isRecord) : [];
};

function codeDefs(raw: Record<string, unknown>, key: string): CodeDef[] {
  return records(raw, key)
    .map(c => ({
      id: str(c["id"]),
      title: str(c["title"]) || str(c["id"]),
      code: str(c["code"]),
    }))
    .filter(c => c.id !== "" && c.code !== "");
}

/** Column identity is its table and name, not a separately editable id. */
export const columnId = (table: ColumnDef["table"], name: string): string =>
  `${table}:${name}`;

function columnsOf(raw: Record<string, unknown>): ColumnDef[] {
  const out: ColumnDef[] = [];
  const at = new Map<string, number>();
  for (const c of records(raw, "columns")) {
    const table = c["table"] === "frames" ? "frames" : "cells";
    const name = str(c["name"]);
    const expr = str(c["expr"]);
    if (name === "" || expr === "") continue;
    const id = columnId(table, name);
    const def: ColumnDef = { id, table, name, expr };
    const i = at.get(id);
    if (i === undefined) {
      at.set(id, out.length);
      out.push(def);
    } else out[i] = def;
  }
  return out;
}

/** Validates and normalises stored or imported JSON; bad entries are dropped. */
export function parseDefs(json: string): CustomDefs {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return EMPTY_DEFS;
  }
  if (!isRecord(raw)) return EMPTY_DEFS;
  return {
    columns: columnsOf(raw),
    detectors: codeDefs(raw, "detectors"),
    plots: codeDefs(raw, "plots"),
  };
}

export const replaceDef = <T extends { id: string }>(
  list: readonly T[],
  def: T,
): T[] => [...list.filter(d => d.id !== def.id), def];

export const removeDef = <T extends { id: string }>(
  list: readonly T[],
  id: string,
): T[] => list.filter(d => d.id !== id);
