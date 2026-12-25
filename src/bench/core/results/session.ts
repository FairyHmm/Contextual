import { browserTime } from "../stats/group.ts";
import { familyOf, sessionName } from "./labels.ts";
import {
  type Cell,
  type Table,
  at,
  fill,
  numCol,
  parseCsv,
  textCol,
} from "./table.ts";

// One loaded bench session: its per-run summary table (runs.csv) and its
// per-frame table (frames.csv), each with a few derived columns so any of
// them can go on an axis. Derived columns are plain columns: the explorer
// treats them exactly like the logged ones.

export interface ExploreSession {
  readonly id: string;
  /** Shown in lists, and the value of the `tag` column. */
  readonly label: string;
  /** The refresh cap the session ran under; 0 when uncapped. */
  readonly capHz: number;
  readonly cells: Table;
  readonly frames: Table;
}

export interface SessionInput {
  readonly id: string;
  readonly label: string;
  /** Per-run summary rows (runs.csv shape). */
  readonly cells: Table;
  /** Per-frame rows (frames.csv shape). */
  readonly frames: Table;
}

export const REFRESH_MS = 1000 / 60;

function withCols(t: Table, extra: Record<string, readonly Cell[]>): Table {
  return { n: t.n, cols: { ...t.cols, ...extra } };
}

function nameCol(t: Table): string[] {
  const v = textCol(t, "variant");
  const m = textCol(t, "method");
  return v.length === t.n && m.length === t.n
    ? v.map((x, i) => `${x}/${m[i] ?? ""}`)
    : fill(t.n, "?");
}

/** One stable key per row: session, method, scene, N, run and frame. */
function idCol(t: Table, session: string): string[] {
  const cols = ["variant", "method", "motion", "n", "run", "index", "mode"];
  const parts = cols.map(c => textCol(t, c));
  return fill(t.n, session).map((s, i) =>
    [s, ...parts.map(p => p[i] ?? "")].join("|"),
  );
}

const ratio = (
  a: readonly number[],
  b: readonly number[],
  n: number,
): number[] =>
  Array.from({ length: n }, (_, i) => {
    const d = b[i] ?? 0;
    return d > 0 ? at(a, i) / d : 0;
  });

/** Adds the shared/derived columns to a session's raw runs and frames tables. */
export function buildSession(input: SessionInput): ExploreSession {
  const { id, label, cells: cells0, frames: frames0 } = input;
  const condition = sessionName(label).note || "base";
  const common = (n: number) => ({
    session: fill(n, id),
    tag: fill(n, label),
    condition: fill(n, condition),
  });
  const nc = cells0.n;
  const cellNames = nameCol(cells0);
  const frame = numCol(cells0, "frame");
  const js = numCol(cells0, "js");
  const browser = numCol(cells0, "browser");
  const cells = withCols(cells0, {
    ...common(nc),
    name: cellNames,
    family: cellNames.map(familyOf),
    id: idCol(cells0, id),
    jsShare: ratio(js, frame, nc),
    browserShare: ratio(browser, frame, nc),
    tail: ratio(numCol(cells0, "frame-p99"), frame, nc),
  });
  const nf = frames0.n;
  const frameNames = nameCol(frames0);
  const iv = numCol(frames0, "interval");
  const fjs = numCol(frames0, "js");
  const tcol = numCol(frames0, "t");
  const fn = numCol(frames0, "n");
  const frun = numCol(frames0, "run");
  const starts = new Map<string, number>();
  for (let i = 0; i < nf; i++) {
    const key = `${frameNames[i] ?? ""}|${fn[i] ?? 0}|${frun[i] ?? 0}`;
    const t = tcol[i] ?? 0;
    const prev = starts.get(key);
    if (prev === undefined || t < prev) starts.set(key, t);
  }
  const frameStart = (i: number): number =>
    starts.get(`${frameNames[i] ?? ""}|${fn[i] ?? 0}|${frun[i] ?? 0}`) ?? 0;
  const frames = withCols(frames0, {
    ...common(nf),
    name: frameNames,
    family: frameNames.map(familyOf),
    id: idCol(frames0, id),
    browser: Array.from({ length: nf }, (_, i) =>
      browserTime(at(iv, i), fjs[i] ?? 0),
    ),
    refreshes: Array.from({ length: nf }, (_, i) =>
      Math.round(at(iv, i) / REFRESH_MS),
    ),
    slot: Array.from({ length: nf }, (_, i) =>
      Math.min(4, Math.max(1, Math.round(at(iv, i) / REFRESH_MS))),
    ),
    window: Array.from(
      { length: nf },
      (_, i) => Math.floor((at(tcol, i) - frameStart(i)) / 500) / 2,
    ),
    refresh: Array.from({ length: nf }, (_, i) =>
      Math.round((at(tcol, i) - frameStart(i)) / REFRESH_MS),
    ),
    fps: Array.from({ length: nf }, (_, i) => {
      const v = iv[i];
      return v === undefined ? Number.NaN : v > 0 ? 1000 / v : 0;
    }),
    jsShare: ratio(fjs, iv, nf),
  });
  const cap = numCol(cells0, "cap-hz")[0];
  return {
    id,
    label,
    capHz: cap !== undefined && Number.isFinite(cap) ? cap : 0,
    cells,
    frames,
  };
}

/** Builds a session from the text of its runs.csv and frames.csv. */
export function sessionFromCsv(
  id: string,
  label: string,
  runsCsv: string,
  framesCsv: string,
): ExploreSession {
  return buildSession({
    id,
    label,
    cells: parseCsv(runsCsv),
    frames: parseCsv(framesCsv),
  });
}
