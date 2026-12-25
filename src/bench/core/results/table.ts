// Columnar tables for the explorer. Bench logs are long-form CSV (one row per
// run or frame); a Table keeps one array per column. Pure: shared by the graphs
// page, harness CLI and tests.

export type Cell = number | string;

export interface Table {
  readonly n: number;
  readonly cols: Readonly<Record<string, readonly Cell[]>>;
}

export const isNumeric = (col: readonly Cell[]): col is readonly number[] =>
  col.length > 0 && typeof col[0] === "number";

const toNumber = (v: Cell): number => {
  if (typeof v === "number") return v;
  return v.trim() === "" ? Number.NaN : Number(v);
};

/** Column value at row i; a missing cell reads as NaN (skipped when plotting). */
export const at = (a: readonly number[], i: number): number =>
  a[i] ?? Number.NaN;

/** A full column of one repeated value. */
export const fill = <T extends Cell>(n: number, v: T): T[] =>
  Array.from({ length: n }, () => v);

/** A column as numbers; empty text cells and a missing column give NaN. */
export function numCol(t: Table, name: string): readonly number[] {
  const c = t.cols[name];
  if (c === undefined) return [];
  return isNumeric(c) ? c : c.map(toNumber);
}

/** A column as text (numbers are formatted). */
const asText = new WeakMap<object, readonly string[]>();

export function textCol(t: Table, name: string): readonly string[] {
  const c = t.cols[name];
  if (c === undefined) return [];
  // kept per column: callers ask once per row, which must not convert each time
  let text = asText.get(c);
  if (text === undefined) {
    text = c.map(String);
    asText.set(c, text);
  }
  return text;
}

/** Splits CSV text into records, handling quotes, doubled quotes and newlines. */
function parseRecords(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const pushRow = (): void => {
    row.push(cell);
    cell = "";
    // A blank line (or whitespace-only line) is not a data row.
    if (row.length > 1 || (row[0] ?? "").trim() !== "") rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell === "") {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      pushRow();
    } else {
      cell += ch;
    }
  }
  pushRow();
  return rows;
}

/**
 * Parses a CSV with a header row and quoted cells (including CR/LF); a column
 * is numeric when its first 50 cells parse as numbers.
 */
export function parseCsv(text: string): Table {
  const rows = parseRecords(text);
  const first = rows[0];
  if (first === undefined) return { n: 0, cols: {} };
  const head = first.map(s => s.trim());
  const raw: string[][] = head.map(() => []);
  let n = 0;
  for (let i = 1; i < rows.length; i++) {
    const parts = rows[i] ?? [];
    for (let j = 0; j < head.length; j++) raw[j]?.push(parts[j] ?? "");
    n++;
  }
  const cols: Record<string, Cell[]> = {};
  head.forEach((name, j) => {
    const col = raw[j] ?? [];
    const numeric =
      col.length > 0 &&
      col
        .slice(0, 50)
        .every(s => s.trim() !== "" && Number.isFinite(Number(s)));
    cols[name] = numeric ? col.map(toNumber) : col;
  });
  return { n, cols };
}

const isBlank = (v: Cell | undefined): boolean =>
  v === undefined || v === "" || (typeof v === "string" && v.trim() === "");

function numericColumn(tables: readonly Table[], name: string): boolean {
  let any = false;
  for (const t of tables) {
    const src = t.cols[name];
    if (src === undefined) continue;
    for (const v of src) {
      if (isBlank(v)) continue;
      any = true;
      if (typeof v !== "number" && !Number.isFinite(Number(v))) return false;
    }
  }
  return any;
}

function concatColumn(
  tables: readonly Table[],
  name: string,
  numeric: boolean,
): Cell[] {
  const col: Cell[] = [];
  for (const t of tables) {
    const src = t.cols[name];
    for (let i = 0; i < t.n; i++) {
      const v = src?.[i];
      if (numeric) col.push(isBlank(v) ? Number.NaN : Number(v));
      else col.push(v === undefined ? "" : String(v));
    }
  }
  return col;
}

/** Stacks tables; a column missing from one is filled with NaN / "". */
export function concatTables(tables: readonly Table[]): Table {
  const names = new Set<string>();
  for (const t of tables)
    for (const name of Object.keys(t.cols)) names.add(name);
  const n = tables.reduce((sum, t) => sum + t.n, 0);
  const cols: Record<string, Cell[]> = {};
  for (const name of names)
    cols[name] = concatColumn(tables, name, numericColumn(tables, name));
  return { n, cols };
}

/** One row as a plain object (for user expressions; slow, use sparingly). */
export function rowOf(t: Table, i: number): Record<string, Cell> {
  const r: Record<string, Cell> = {};
  for (const [name, col] of Object.entries(t.cols)) {
    const v = col[i];
    if (v !== undefined) r[name] = v;
  }
  return r;
}

/** The rows at the given indices as a table, reusing the source when whole. */
export function pickRows(t: Table, rows: readonly number[]): Table {
  if (rows.length === t.n) return t;
  const cols: Record<string, Cell[]> = {};
  for (const [name, col] of Object.entries(t.cols))
    cols[name] = rows.map(i => col[i] ?? "");
  return { n: rows.length, cols };
}
