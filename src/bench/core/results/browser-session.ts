import type { BenchRun, BenchSession } from "./bench.ts";
import type { StoredFrames } from "./frames.ts";
import { stampOf } from "./labels.ts";
import { type ExploreSession, buildSession } from "./session.ts";
import type { Table } from "./table.ts";
import { fill } from "./table.ts";

// Turns a run measured in this browser (the session store's typed summaries,
// the frames in IndexedDB) straight into an explorer session: no CSV text in
// between, so log columns and storage records stay independent.

function runsTable(s: BenchSession): Table {
  const rows = s.results;
  const n = rows.length;
  const numbers = (key: keyof BenchRun): number[] =>
    rows.map(r => Number(r[key]));
  return {
    n,
    cols: {
      variant: rows.map(r => r.variant),
      method: rows.map(r => r.method),
      motion: fill(n, s.motion),
      n: numbers("n"),
      run: numbers("run"),
      mode: fill(n, s.mode),
      "cap-hz": fill(n, s.hz),
      "window-s": fill(n, s.seconds),
      frame: numbers("frame"),
      "frame-mean": numbers("frameMean"),
      "frame-p95": numbers("frameP95"),
      "frame-p99": numbers("frameP99"),
      delivered: numbers("delivered"),
      dropped: numbers("dropped"),
      "frame-max": numbers("frameMax"),
      low1: numbers("low1"),
      js: numbers("js"),
      browser: numbers("browser"),
      count: numbers("count"),
    },
  };
}

function framesTable(s: BenchSession, stored: readonly StoredFrames[]): Table {
  const variant: string[] = [];
  const method: string[] = [];
  const motion: string[] = [];
  const n: number[] = [];
  const run: number[] = [];
  const index: number[] = [];
  const t: number[] = [];
  const interval: number[] = [];
  const js: number[] = [];
  for (const f of stored) {
    const [v = "", m = ""] = f.name.split("/");
    for (let i = 0; i < f.interval.length; i++) {
      variant.push(v);
      method.push(m);
      motion.push(s.motion);
      n.push(f.n);
      run.push(f.run);
      index.push(i);
      t.push(f.t[i] ?? 0);
      interval.push(f.interval[i] ?? 0);
      js.push(f.js[i] ?? 0);
    }
  }
  return {
    n: interval.length,
    cols: { variant, method, motion, n, run, index, t, interval, js },
  };
}

/** "line frames · 17 Dec 17:34", without any conditions query. */
export function browserName(s: BenchSession): string {
  return `${s.motion} ${s.mode} · ${stampOf(s.createdAt)}`;
}

/** "line frames · 17 Dec 17:34 · glyph=roll": parsed back by labels.ts. */
export function browserLabel(s: BenchSession): string {
  const q = s.query === "" ? "" : ` · ${s.query}`;
  return `${browserName(s)}${q}`;
}

/** Builds the explorer session directly from the runner's typed records. */
export function browserSession(
  s: BenchSession,
  stored: readonly StoredFrames[],
): ExploreSession {
  return buildSession({
    id: `browser:${s.id}`,
    label: browserLabel(s),
    cells: runsTable(s),
    frames: framesTable(s, stored),
  });
}
