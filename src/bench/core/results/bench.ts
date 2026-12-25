// The bench data contract: frame/run/session shapes and the summary formulas
// that turn measured frames into the numbers the lab, graphs and CLI share.

import { browserTime, groupBy } from "../stats/group.ts";
import { mean, median, percentile } from "../stats/math.ts";
import { isRecord } from "./guard.ts";

/** One recorded frame: rAF timestamp, interval and callback duration, ms. */
export interface BenchFrame {
  t: number;
  interval: number;
  js: number;
}
/** The numeric summary of one measured run (no identity attached). */
export interface BenchSummary {
  frame: number;
  frameMean: number;
  frameP95: number;
  frameP99: number;
  delivered: number;
  /** Missed vsyncs per second (0 uncapped). */
  dropped: number;
  frameMax: number;
  /** 1000 / mean of the worst 1% of frame intervals. */
  low1: number;
  js: number;
  browser: number;
  count: number;
}
/** One measured run: its summary plus the config that produced it. */
export interface BenchRun extends BenchSummary {
  variant: string;
  method: string;
  /** "variant/method", as printed in tables. */
  name: string;
  n: number;
  run: number;
}
/** A whole runner session: the options it ran under and every run's result. */
export interface BenchSession {
  id: string;
  createdAt: string;
  mode: "time" | "frames";
  motion: string;
  /** Extra URL params applied to every config. */
  query: string;
  order: string;
  runs: number;
  hz: number;
  seconds: number;
  warmupSeconds: number;
  frames: number;
  warmupFrames: number;
  /** Chart kinds to draw: any of "headline", "split", "p95". */
  charts: string[];
  done: boolean;
  results: BenchRun[];
  errors: string[];
}
/** Chart kinds the graphs page and suite sessions ask for by default. */
export const DEFAULT_CHARTS = ["headline", "split", "p95"] as const;

/** The numeric run fields stored in a session and written to runs.csv. */
export const RUN_NUMBER_FIELDS = [
  "n",
  "run",
  "frame",
  "frameMean",
  "frameP95",
  "frameP99",
  "delivered",
  "dropped",
  "frameMax",
  "low1",
  "js",
  "browser",
  "count",
] as const satisfies readonly (keyof BenchRun)[];

type RunNumbers = Pick<BenchRun, (typeof RUN_NUMBER_FIELDS)[number]>;
export const isRunNumbers = (x: unknown): x is RunNumbers =>
  isRecord(x) && RUN_NUMBER_FIELDS.every(k => typeof x[k] === "number");

/**
 * Summarises the measured frames of one run. `hz` is the vsync cap (60 in time
 * mode, 0 in frames mode, where nothing can be dropped).
 */
export function summarizeFrames(
  frames: readonly BenchFrame[],
  hz: number,
): BenchSummary {
  const intervals = frames.map(f => f.interval);
  const work = frames.map(f => f.js);
  const browser = intervals.map((v, i) => browserTime(v, work[i] ?? 0));
  const elapsed =
    frames.length > 1
      ? ((frames[frames.length - 1]?.t ?? 0) - (frames[0]?.t ?? 0)) / 1000
      : 0;
  const budget = hz > 0 ? 1000 / hz : 0;
  const missed =
    budget > 0
      ? intervals.reduce(
          (sum, interval) =>
            sum + Math.max(0, Math.round(interval / budget) - 1),
          0,
        )
      : 0;
  const worst = intervals.toSorted((a, b) => b - a);
  const tail = Math.max(1, Math.ceil(worst.length * 0.01));
  const low1 =
    worst.length > 0
      ? 1000 / (worst.slice(0, tail).reduce((sum, v) => sum + v, 0) / tail)
      : 0;
  return {
    frame: median(intervals),
    frameMean: intervals.length > 0 ? mean(intervals) : 0,
    frameP95: percentile(intervals, 0.95),
    frameP99: percentile(intervals, 0.99),
    delivered: elapsed > 0 ? (frames.length - 1) / elapsed : 0,
    dropped: budget > 0 && elapsed > 0 ? missed / elapsed : 0,
    frameMax: worst[0] ?? 0,
    low1,
    js: median(work),
    browser: median(browser),
    count: frames.length,
  };
}

/** One method at one N, median over the repeats of a session. */
export interface AggRow {
  name: string;
  variant: string;
  method: string;
  n: number;
  frame: number;
  frameP95: number;
  delivered: number;
  dropped: number;
  js: number;
  browser: number;
}

/** Medians per (method, N), sorted by method then N. */
export function aggregateRuns(results: readonly BenchRun[]): AggRow[] {
  const groups = groupBy(results, r => `${r.name}@${r.n}`);
  const med = (list: readonly BenchRun[], f: (r: BenchRun) => number): number =>
    median(list.map(f));
  return [...groups.values()]
    .map(list => {
      const first = list[0];
      if (first === undefined) throw new Error("empty group");
      return {
        name: first.name,
        variant: first.variant,
        method: first.method,
        n: first.n,
        frame: med(list, r => r.frame),
        frameP95: med(list, r => r.frameP95),
        delivered: med(list, r => r.delivered),
        dropped: med(list, r => r.dropped),
        js: med(list, r => r.js),
        browser: med(list, r => r.browser),
      };
    })
    .toSorted((a, b) => a.name.localeCompare(b.name) || a.n - b.n);
}

/** The first N at which a method crosses each threshold (null = never). */
export interface ThresholdRow {
  name: string;
  fps60: number | null;
  fps30: number | null;
  ms60: number | null;
  ms30: number | null;
}

/**
 * Lowest measured N where delivered FPS falls below 60 / 30 (time mode), or
 * uncapped frame cost crosses 16.7 / 33.3 ms (frames mode).
 */
export function thresholds(rows: readonly AggRow[]): ThresholdRow[] {
  const names = [...new Set(rows.map(r => r.name))].toSorted();
  const first = (name: string, ok: (r: AggRow) => boolean): number | null => {
    const hit = rows
      .filter(r => r.name === name && ok(r))
      .toSorted((a, b) => a.n - b.n)[0];
    return hit?.n ?? null;
  };
  return names.map(name => ({
    name,
    fps60: first(name, r => r.delivered < 60),
    fps30: first(name, r => r.delivered < 30),
    ms60: first(name, r => r.frame > 1000 / 60),
    ms30: first(name, r => r.frame > 1000 / 30),
  }));
}
