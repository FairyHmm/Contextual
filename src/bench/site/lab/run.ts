import type { Entry } from "../../core/methods/entries.ts";
import {
  type BenchOptions,
  DEFAULT_HZ,
  benchSessionMeta,
  timeWindowMs,
} from "../../core/methods/protocol.ts";
import { newSessionId } from "../../core/results/keys.ts";
import { loadSession, saveSession } from "../storage/store.ts";
import { type QueueConfig, runQueue } from "./runqueue";

// Runs the chosen methods under one set of conditions in the given iframe,
// storing results where the explorer and graphs pages read them.

export interface RunSettings {
  motion: string;
  query: string;
  n: number;
  mode: "time" | "frames";
  seconds: number;
  warmupSeconds: number;
  frames: number;
  warmupFrames: number;
  repeats: number;
}

export const DEFAULT_SETTINGS = {
  mode: "time" as const,
  seconds: 3,
  warmupSeconds: 1,
  frames: 300,
  warmupFrames: 60,
  repeats: 1,
};

export async function startRun(
  s: RunSettings,
  entries: Entry[],
  frame: HTMLIFrameElement,
  signal: AbortSignal,
  onStatus: (sessionId: string, line: string) => void,
): Promise<{ sessionId: string; stopped: boolean }> {
  const sessionId = newSessionId();
  const hz = s.mode === "time" ? DEFAULT_HZ : 0;
  const bench: BenchOptions = {
    mode: s.mode,
    hz,
    seconds: s.seconds,
    warmupSeconds: s.warmupSeconds,
    frames: s.frames,
    warmupFrames: s.warmupFrames,
    session: sessionId,
    run: 1,
  };
  const { totalMs } = timeWindowMs(
    s.mode === "time",
    s.seconds,
    s.warmupSeconds,
  );
  const cfg: QueueConfig = {
    entries,
    ns: [s.n],
    repeats: s.repeats,
    order: "forward",
    motion: s.motion,
    query: s.query,
    bench,
    timeoutMs: s.mode === "time" ? totalMs + 30_000 : 240_000,
  };
  const session = {
    ...benchSessionMeta(bench, s.motion, s.query),
    order: cfg.order,
    runs: s.repeats,
  };
  saveSession(session);
  const stopped = await runQueue(
    frame,
    cfg,
    sessionId,
    line => {
      onStatus(sessionId, line);
    },
    signal,
  );
  const finished = loadSession(sessionId);
  if (finished !== null) {
    finished.done = true;
    saveSession(finished);
  }
  return { sessionId, stopped };
}
