import { PARAM_KEYS } from "../../../app/params.ts";
import { bad, intParam } from "../../../app/parse.ts";
import { type BenchSession, DEFAULT_CHARTS } from "../results/bench.ts";

// The bench protocol query string: the one place that names its keys and
// parses/writes them for the stage, runner and graph pages.

export type BenchMode = "time" | "frames";

/** Default refresh cap in Hz for time mode. */
export const DEFAULT_HZ = 60;

/** A time-mode window in ms, or zeroes in frames mode. */
export function timeWindowMs(
  timeBased: boolean,
  seconds: number,
  warmupSeconds: number,
): { totalMs: number; warmupMs: number } {
  return timeBased
    ? {
        totalMs: (warmupSeconds + seconds) * 1000,
        warmupMs: warmupSeconds * 1000,
      }
    : { totalMs: 0, warmupMs: 0 };
}

/** Bench protocol carried on the stage URL (`bench=1&bmode=…`). */
export interface BenchOptions {
  mode: BenchMode;
  /** Vsync cap in Hz (time mode); 0 in frames mode. */
  hz: number;
  /** Measured window in seconds (time mode). */
  seconds: number;
  /** Warm-up in seconds (time mode). */
  warmupSeconds: number;
  /** Measured frames (frames mode). */
  frames: number;
  /** Warm-up frames (frames mode). */
  warmupFrames: number;
  /** Session id the result belongs to. */
  session: string;
  /** Repeat index of this run within its (method, N) group. */
  run: number;
}

export const BENCH_KEYS = {
  enabled: "bench",
  mode: "bmode",
  hz: "bhz",
  seconds: "bseconds",
  warmupSeconds: "bwarmup",
  frames: "bframes",
  warmupFrames: "bwarmupframes",
  session: "bsession",
  run: "brun",
} as const;

/** Demo params the runner writes; kept out of a session's extra query. */
export const RUNNER_KEYS = [
  PARAM_KEYS.variant,
  PARAM_KEYS.method,
  PARAM_KEYS.n,
  PARAM_KEYS.seed,
  PARAM_KEYS.motion,
] as const;

/** Every URL key owned by the stage/runner protocol. */
export const PROTOCOL_KEYS: ReadonlySet<string> = new Set([
  ...RUNNER_KEYS,
  ...Object.values(BENCH_KEYS),
]);

type NumberField = Exclude<keyof BenchOptions, "mode" | "session">;

interface NumberRule {
  readonly field: NumberField;
  readonly fallback: (mode: BenchMode) => number;
  /** Smallest valid integer; hz is 0 in frames mode, positive in time mode. */
  readonly min: (mode: BenchMode) => number;
}

const NUMBER_RULES: readonly NumberRule[] = [
  {
    field: "hz",
    fallback: mode => (mode === "time" ? DEFAULT_HZ : 0),
    min: mode => (mode === "time" ? 1 : 0),
  },
  { field: "seconds", fallback: () => 5, min: () => 1 },
  { field: "warmupSeconds", fallback: () => 2, min: () => 0 },
  { field: "frames", fallback: () => 300, min: () => 1 },
  { field: "warmupFrames", fallback: () => 60, min: () => 0 },
  { field: "run", fallback: () => 1, min: () => 1 },
];

function numberParam(
  q: URLSearchParams,
  field: NumberField,
  mode: BenchMode,
): number {
  const rule = NUMBER_RULES.find(r => r.field === field);
  if (rule === undefined) throw new Error(`missing bench rule for ${field}`);
  const key = BENCH_KEYS[field];
  const min = rule.min(mode);
  return intParam(
    q.get(key),
    key,
    rule.fallback(mode),
    min > 0 ? "a positive integer" : "a non-negative integer",
    v => Number.isInteger(v) && v >= min,
  );
}

function numbersOf(
  q: URLSearchParams,
  mode: BenchMode,
): Record<NumberField, number> {
  return {
    hz: numberParam(q, "hz", mode),
    seconds: numberParam(q, "seconds", mode),
    warmupSeconds: numberParam(q, "warmupSeconds", mode),
    frames: numberParam(q, "frames", mode),
    warmupFrames: numberParam(q, "warmupFrames", mode),
    run: numberParam(q, "run", mode),
  };
}

/** Parses the bench protocol from the stage URL, or null when `bench` is absent. */
export function benchOptionsOf(search: string): BenchOptions | null {
  const q = new URLSearchParams(search);
  if (q.get(BENCH_KEYS.enabled) !== "1") return null;
  const modeRaw = q.get(BENCH_KEYS.mode) ?? "time";
  if (modeRaw !== "time" && modeRaw !== "frames") {
    bad(BENCH_KEYS.mode, modeRaw, "time|frames");
  }
  const mode: BenchMode = modeRaw;
  return {
    mode,
    ...numbersOf(q, mode),
    session: q.get(BENCH_KEYS.session) ?? `adhoc-${Date.now().toString(36)}`,
  };
}

/** Writes the bench protocol into a query (existing keys are replaced). */
export function benchQuery(
  bench: BenchOptions,
  q: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  q.set(BENCH_KEYS.enabled, "1");
  q.set(BENCH_KEYS.session, bench.session);
  q.set(BENCH_KEYS.mode, bench.mode);
  for (const { field } of NUMBER_RULES)
    q.set(BENCH_KEYS[field], String(bench[field]));
  return q;
}

/** The extra demo query carried by a stage URL (conditions, not protocol). */
export function demoQueryOf(search: string): string {
  const q = new URLSearchParams(search);
  for (const key of PROTOCOL_KEYS) q.delete(key);
  return q.toString();
}

/** The stored session skeleton for a run measured under `bench`. */
export function benchSessionMeta(
  bench: BenchOptions,
  motion: string,
  query: string,
): BenchSession {
  const { session, mode, run: _run, ...counters } = bench;
  return {
    id: session,
    createdAt: new Date().toISOString(),
    mode,
    motion,
    query,
    order: "forward",
    runs: 1,
    ...counters,
    charts: [...DEFAULT_CHARTS],
    done: false,
    results: [],
    errors: [],
  };
}
