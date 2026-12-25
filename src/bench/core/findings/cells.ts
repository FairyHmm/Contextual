import { sessionName } from "../results/labels.ts";
import type { ExploreSession } from "../results/session.ts";
import { at, numCol, textCol } from "../results/table.ts";
import { groupBy } from "../stats/group.ts";
import { corr, median, stdev } from "../stats/math.ts";
import { type Filter, eq } from "../stats/query.ts";
import { peaksOf, twoStates, type TwoStates } from "./shape.ts";
import type { Detector, Suggestion } from "./types.ts";

// Shared helpers for the built-in detectors: frame cells and the detector
// wrappers that run one function per cell or per session.
export const where = (s: ExploreSession): string => {
  const { title, note, when } = sessionName(s.label);
  return [title, note, when].filter(Boolean).join(" · ");
};
export const clampScore = (v: number): number => Math.min(1.5, v);

// The frames of one (method, N) pair: one interval series per run.
export interface FrameCell {
  readonly session: ExploreSession;
  readonly name: string;
  readonly n: number;
  readonly runs: readonly (readonly number[])[];
}
const cache = new WeakMap<ExploreSession, FrameCell[]>();

interface Acc {
  name: string;
  n: number;
  runs: Map<number, number[]>;
}

function accumulate(s: ExploreSession): Acc[] {
  const name = textCol(s.frames, "name");
  const n = numCol(s.frames, "n");
  const run = numCol(s.frames, "run");
  const iv = numCol(s.frames, "interval");
  const rows = Array.from({ length: s.frames.n }, (_, i) => i);
  const cell = (i: number): string => `${name[i] ?? ""}|${at(n, i)}`;
  return [...groupBy(rows, cell).values()].map(members => {
    const first = members[0] ?? 0;
    const byRun = groupBy(members, i => at(run, i));
    return {
      name: name[first] ?? "",
      n: at(n, first),
      runs: new Map([...byRun].map(([r, is]) => [r, is.map(i => at(iv, i))])),
    };
  });
}

export function frameCells(s: ExploreSession): FrameCell[] {
  const hit = cache.get(s);
  if (hit !== undefined) return hit;
  const out = accumulate(s).map(g => ({
    session: s,
    name: g.name,
    n: g.n,
    runs: [...g.runs.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]),
  }));
  cache.set(s, out);
  return out;
}

export const cellFocus = (c: FrameCell, more: Filter[] = []): Filter[] => [
  eq("name", c.name),
  eq("n", String(c.n)),
  ...more,
];
// the same N, every method: the found cell is focused, the rest is context
export const cellKeep = (c: FrameCell, more: Filter[] = []): Filter[] => [
  eq("n", String(c.n)),
  ...more,
];
export const tagOf = (c: FrameCell): string =>
  `${c.name} N=${c.n} (${where(c.session)})`;

/** What per-cell detectors get: the pooled frames and some summary facts. */
export interface CellFacts {
  readonly c: FrameCell;
  readonly all: readonly number[];
  readonly lg: readonly number[];
  readonly p50: number;
  /** Spread of log frame time. */
  readonly cv: number;
  /** Mean pairwise run-to-run correlation; null with fewer than 3 runs. */
  readonly rdet: number | null;
  /** Fast / slow split of the pooled frame times, when there is one. */
  readonly states: TwoStates | null;
}

function runCorr(runs: readonly (readonly number[])[]): number | null {
  if (runs.length < 3) return null;
  const [a, b, c] = runs;
  if (a === undefined || b === undefined || c === undefined) return null;
  return (corr(a, b) + corr(a, c) + corr(b, c)) / 3;
}

function computeFacts(c: FrameCell): CellFacts | null {
  const first = c.runs[0];
  if (first === undefined || first.length < 120) return null;
  const all = c.runs.flat();
  const p50 = median(all);
  if (p50 < 1) return null;
  const cv = stdev(all.map(Math.log));
  const rdet = runCorr(c.runs.map(r => r.map(Math.log)));
  const lg = all.map(Math.log10);
  return { c, all, lg, p50, cv, rdet, states: twoStates(lg) };
}

const factsCache = new WeakMap<FrameCell, CellFacts | null>();

/** The cell's summary facts, computed once however many detectors ask. */
function factsOf(c: FrameCell): CellFacts | null {
  const hit = factsCache.get(c);
  if (hit !== undefined) return hit;
  const f = computeFacts(c);
  factsCache.set(c, f);
  return f;
}

const peaksCache = new WeakMap<CellFacts, number[]>();

/** Separate frame-time peaks (ms) of the cell, computed once. */
export function peaksFor(f: CellFacts): number[] {
  const hit = peaksCache.get(f);
  if (hit !== undefined) return hit;
  const p = peaksOf(f.lg);
  peaksCache.set(f, p);
  return p;
}

/** A detector that looks at one frame cell at a time. */
export const perCell = (
  id: string,
  title: string,
  fn: (f: CellFacts, s: ExploreSession) => Suggestion[],
): Detector => ({
  id,
  title,
  run: ctx =>
    ctx.sessions.flatMap(s =>
      frameCells(s).flatMap(c => {
        const f = factsOf(c);
        return f === null ? [] : fn(f, s);
      }),
    ),
});

/** A detector that scans one session's per-run summary table at a time. */
export const perSession = (
  id: string,
  title: string,
  fn: (s: ExploreSession) => Suggestion[],
): Detector => ({
  id,
  title,
  run: ctx => ctx.sessions.flatMap(fn),
});
