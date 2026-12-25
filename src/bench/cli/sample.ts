import type { Page } from "playwright";

import {
  type BenchFrame,
  type BenchSummary,
  summarizeFrames,
} from "../core/results/bench.ts";

// Injects a rAF recorder. Frame mode (limit > 0) stops after N frames on a
// synthetic 1/60 s clock; time mode (totalMs > 0) stops after a wall-clock
// window on real elapsed ms.
export const recordFrames = (
  limit: number,
  totalMs: number,
  warmupMs: number,
): string => `
window.__frames = [];
window.__done = false;
const raf = window.requestAnimationFrame.bind(window);
const LIMIT = ${limit};
const TOTAL = ${totalMs};
const WARMUP = ${warmupMs};
let start = 0;
let prev = 0;
let count = 0;
window.requestAnimationFrame = cb => {
  if (LIMIT > 0 && count >= LIMIT) return 0;
  return raf(ts => {
    if (start === 0) start = ts;
    const elapsed = ts - start;
    if (TOTAL > 0 && elapsed > TOTAL) {
      window.__done = true;
      return;
    }
    const interval = prev > 0 ? ts - prev : 0;
    prev = ts;
    count++;
    const jsStart = performance.now();
    cb(TOTAL > 0 ? elapsed : (count - 1) * (1000 / 60));
    const js = performance.now() - jsStart;
    if (TOTAL === 0 || elapsed >= WARMUP) {
      window.__frames.push([ts, interval, js]);
    }
  });
};`;

export const STAGE_FAILURE = `(() => {
  const s = document.getElementById("stage");
  return s !== null && s.children.length === 0 ? s.textContent || "empty stage" : null;
})()`;

/** One measured frame, as recorded in the page. */
export type Frame = BenchFrame;

/** A run's summary plus the frame records it was computed from. */
export interface Sample extends BenchSummary {
  frames: Frame[];
}

export interface MeasureOptions {
  /** Frame mode: warm-up frames and measured frames. */
  warmup: number;
  frames: number;
  /** Time mode: total and warm-up window in ms; 0 = frame mode. */
  totalMs: number;
  warmupMs: number;
}

export async function measure(
  page: Page,
  url: string,
  opts: MeasureOptions,
  /** 0 = uncapped; otherwise the vsync interval in ms. */
  budget: number,
): Promise<Sample> {
  await page.goto(url);
  const failure = await page.evaluate<string | null>(STAGE_FAILURE);
  if (failure !== null) throw new Error(failure);
  await page.waitForFunction(
    opts.totalMs > 0
      ? "window.__done === true"
      : `window.__frames.length >= ${opts.warmup + opts.frames}`,
    undefined,
    { polling: 100, timeout: opts.totalMs > 0 ? 120_000 : 0 },
  );
  const recorded =
    await page.evaluate<[number, number, number][]>("window.__frames");
  const kept =
    opts.totalMs > 0
      ? recorded
      : recorded.slice(opts.warmup, opts.warmup + opts.frames);
  // The benchmark's `budget` is the vsync interval in ms; summarizeFrames
  // takes the refresh rate in Hz.
  const frames: Frame[] = kept.map(([t, interval, js]) => ({
    t,
    interval,
    js,
  }));
  return {
    ...summarizeFrames(frames, budget > 0 ? 1000 / budget : 0),
    frames,
  };
}
