// Per-frame records live in IndexedDB (sessions keep summaries in
// localStorage). The runner stage iframe writes; the explorer reads.

import type { BenchFrame } from "./bench.ts";
import { isRecord } from "./guard.ts";

/** The frames of one run, as parallel arrays (compact to store). */
export interface StoredFrames {
  key: string;
  session: string;
  /** "variant/method" */
  name: string;
  n: number;
  run: number;
  t: number[];
  interval: number[];
  js: number[];
}

export const frameKey = (
  session: string,
  name: string,
  n: number,
  run: number,
): string => `${session}|${name}|${n}|${run}`;

export function toStored(
  session: string,
  name: string,
  n: number,
  run: number,
  frames: readonly BenchFrame[],
): StoredFrames {
  return {
    key: frameKey(session, name, n, run),
    session,
    name,
    n,
    run,
    t: frames.map(f => f.t),
    interval: frames.map(f => f.interval),
    js: frames.map(f => f.js),
  };
}

/** Validates one stored record before the explorer uses its arrays. */
export function isStored(x: unknown): x is StoredFrames {
  return (
    isRecord(x) &&
    typeof x["key"] === "string" &&
    typeof x["session"] === "string" &&
    typeof x["name"] === "string" &&
    typeof x["n"] === "number" &&
    typeof x["run"] === "number" &&
    Array.isArray(x["t"]) &&
    Array.isArray(x["interval"]) &&
    Array.isArray(x["js"])
  );
}
