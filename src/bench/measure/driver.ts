import type { Renderer } from "../../render/utils/types";
import type { Simulation } from "../../sim/utils/world";
import { type BenchOptions, timeWindowMs } from "../core/methods/protocol.ts";
import {
  type BenchFrame,
  type BenchSummary,
  summarizeFrames,
} from "../core/results/bench.ts";

// Measured driver used by src/main.ts when the URL has `bench=1`. Time mode
// advances real elapsed time; frames mode steps 1/60 s. Warm-up frames are
// rendered but not recorded. Async renders are awaited, and frames mode stays
// rAF-paced.

/** Fixed step, as in the live driver (`app/loop.ts`). */
const FIXED = 1 / 60;
const MAX_DT = 0.1;

/** What a measured run yields: its summary and the frames it came from. */
export interface MeasuredRun {
  summary: BenchSummary;
  frames: BenchFrame[];
}

/**
 * Runs the scene under the bench protocol, resolving with the summary and
 * measured frames. Requests frames only while measuring.
 */
export function measureRun(
  sim: Simulation,
  renderer: Renderer,
  opts: BenchOptions,
): Promise<MeasuredRun> {
  const { totalMs, warmupMs } = timeWindowMs(
    opts.mode === "time",
    opts.seconds,
    opts.warmupSeconds,
  );
  return new Promise<MeasuredRun>(resolve => {
    const frames: BenchFrame[] = [];
    let start = 0;
    let prev = 0;
    let seen = 0;
    const step = async (ts: number): Promise<void> => {
      if (start === 0) start = ts;
      const elapsed = ts - start;
      if (opts.mode === "time" && elapsed > totalMs) {
        resolve({ summary: summarizeFrames(frames, opts.hz), frames });
        return;
      }
      const interval = prev > 0 ? ts - prev : 0;
      const dt = prev > 0 ? Math.min((ts - prev) / 1000, MAX_DT) : 0;
      prev = ts;
      seen += 1;
      const jsStart = performance.now();
      sim.step(opts.mode === "time" ? dt : FIXED);
      await renderer.render(sim.world);
      const js = performance.now() - jsStart;
      const measured =
        opts.mode === "time" ? elapsed >= warmupMs : seen > opts.warmupFrames;
      if (measured) frames.push({ t: ts, interval, js });
      const done = opts.mode === "time" ? false : frames.length >= opts.frames;
      if (done) {
        resolve({ summary: summarizeFrames(frames, 0), frames });
        return;
      }
      requestAnimationFrame(frame);
    };
    const frame = (ts: number): void => {
      void step(ts);
    };
    requestAnimationFrame(frame);
  });
}
