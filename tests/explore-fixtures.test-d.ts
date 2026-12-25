import {
  type ExploreSession,
  sessionFromCsv,
} from "../src/bench/core/results/session.ts";

// Synthetic sessions for the explorer tests: build the same CSV text the
// harness writes, so parsing and derived columns are exercised too.

export interface FrameSpec {
  readonly name: string;
  readonly n: number;
  /** Interval series, one per run. */
  readonly runs: readonly (readonly number[])[];
}

export interface CellSpec {
  readonly name: string;
  readonly n: number;
  readonly frame: number;
  readonly js?: number;
  readonly browser?: number;
  readonly delivered?: number;
  readonly motion?: string;
  readonly mode?: string;
}

const RUN_HEAD =
  "variant,method,motion,n,run,mode,cap-hz,window-s,frame,frame-mean,frame-p95,frame-p99,delivered,dropped,frame-max,low1,js,browser,count";
const FRAME_HEAD = "variant,method,motion,n,run,index,t,interval,js";

const split = (name: string): [string, string] => {
  const [v = "", m = ""] = name.split("/");
  return [v, m];
};

export function makeSession(
  id: string,
  opts: {
    capHz?: number;
    frames?: readonly FrameSpec[];
    cells?: readonly CellSpec[];
  },
): ExploreSession {
  const runs = (opts.cells ?? []).map(c => {
    const [v, m] = split(c.name);
    const f = c.frame;
    return [
      v,
      m,
      c.motion ?? "line",
      c.n,
      1,
      c.mode ?? "frames",
      opts.capHz ?? 0,
      5,
      f,
      f,
      f,
      f,
      c.delivered ?? 0,
      0,
      f,
      0,
      c.js ?? 1,
      c.browser ?? f,
      1,
    ].join(",");
  });
  const frames = (opts.frames ?? []).flatMap(f => {
    const [v, m] = split(f.name);
    return f.runs.flatMap((r, ri) =>
      r.map((iv, i) => [v, m, "line", f.n, ri + 1, i, i * 16, iv, 1].join(",")),
    );
  });
  return sessionFromCsv(
    id,
    id,
    [RUN_HEAD, ...runs].join("\n"),
    [FRAME_HEAD, ...frames].join("\n"),
  );
}

export const series = (n: number, fn: (i: number) => number): number[] =>
  Array.from({ length: n }, (_, i) => fn(i));
