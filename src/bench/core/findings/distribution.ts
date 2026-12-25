import { corr, mean } from "../stats/math.ts";
import { eq } from "../stats/query.ts";
import {
  type CellFacts,
  cellFocus,
  cellKeep,
  clampScore,
  peaksFor,
  perCell,
  tagOf,
} from "./cells.ts";
import { specOf } from "./forms.ts";
import { isBimodal } from "./shape.ts";
import type { ChartSpec } from "./spec.ts";
import type { Detector, Suggestion } from "./types.ts";

// Per-cell detectors on the frame-time distribution: reproducibility, states, clusters, drift.

const intervalHist = (
  f: CellFacts,
  patch: Partial<ChartSpec> = {},
): ChartSpec =>
  specOf("hist", [f.c.session.id], {
    focus: cellFocus(f.c),
    steps: {
      keep: cellKeep(f.c),
      group: "name",
      compare: "none",
    },
    ...patch,
  });

export const determinism: Detector = perCell(
  "determinism",
  "Frame cost repeats run to run",
  f =>
    f.rdet !== null && f.rdet > 0.6 && f.cv > 0.12
      ? [
          {
            kind: "determinism",
            score: f.rdet * Math.min(1, f.cv * 3),
            reason: `${tagOf(f.c)}: per-frame cost repeats from run to run (r=${f.rdet.toFixed(2)})`,
            spec: specOf("trace", [f.c.session.id], {
              focus: cellFocus(f.c, [{ col: "index", op: "<", value: "150" }]),
              steps: { keep: cellKeep(f.c), compare: "none" },
            }),
          },
        ]
      : [],
);

export const multimodal: Detector = perCell(
  "multimodal",
  "Two frame-time states",
  f => {
    const t = f.states;
    if (t === null || !isBimodal(t)) return [];
    // several clusters are the comb detector's: two states would understate them
    if (f.c.session.capHz <= 0 && peaksFor(f).length >= 3) return [];
    const slow = (t.slowShare * 100).toFixed(0);
    return [
      {
        kind: "multimodal",
        score:
          clampScore(Math.log10(t.ratio)) *
          Math.min(t.slowShare, 1 - t.slowShare) *
          3,
        reason: `${tagOf(f.c)}: two frame-time states, ${(10 ** t.lo).toFixed(1)} vs ${(10 ** t.hi).toFixed(1)} ms (${slow}% slow)`,
        spec: intervalHist(f),
      },
    ];
  },
);

export const comb: Detector = perCell(
  "comb",
  "Several separate frame-time clusters",
  f => {
    if (f.c.session.capHz > 0) return [];
    const pk = peaksFor(f);
    if (pk.length < 3) return [];
    const at = pk
      .slice(0, 5)
      .map(v => v.toFixed(0))
      .join(", ");
    return [
      {
        kind: "comb",
        score: clampScore(pk.length / 4),
        reason: `${tagOf(f.c)}: frame times pile up in ${pk.length} separate clusters (${at} ms)`,
        spec: intervalHist(f),
      },
    ];
  },
);

/** Smoothed-series trend of one run: correlation with time, first/last third. */
function trendOf(run: readonly number[]): { r: number; ratio: number } {
  const w = 15;
  const a: number[] = [];
  for (let i = 0; i + w <= run.length; i++) a.push(mean(run.slice(i, i + w)));
  const third = Math.floor(a.length / 3);
  return {
    r: corr(
      a,
      a.map((_, i) => i),
    ),
    ratio: mean(a.slice(0, third)) / mean(a.slice(-third)),
  };
}

function driftOf(f: CellFacts): { down: boolean; g: number } | null {
  if (f.c.runs.length < 2) return null;
  const trend = f.c.runs.map(trendOf);
  const down = trend.every(t => t.r < -0.5 && t.ratio > 1.3);
  const up = trend.every(t => t.r > 0.5 && t.ratio < 0.77);
  if (!down && !up) return null;
  return { down, g: Math.exp(mean(trend.map(t => Math.log(t.ratio)))) };
}

export const drift: Detector = perCell(
  "drift",
  "Steady drift across the window",
  (f): Suggestion[] => {
    const d = driftOf(f);
    if (d === null) return [];
    const x = (d.down ? d.g : 1 / d.g).toFixed(1);
    return [
      {
        kind: "drift",
        score: clampScore(Math.abs(Math.log2(d.g)) / 2),
        reason: `${tagOf(f.c)}: the first third is x${x} ${d.down ? "slower" : "faster"} than the last in every run`,
        spec: specOf("windows", [f.c.session.id], {
          focus: cellFocus(f.c, [eq("run", "1")]),
          steps: {
            keep: cellKeep(f.c),
            summarise: { measure: "interval", stat: "mean" },
            compare: "none",
          },
        }),
      },
    ];
  },
);
