import { REFRESH_MS } from "../results/session.ts";
import { quantile } from "../stats/math.ts";
import { eq } from "../stats/query.ts";
import { cellFocus, cellKeep, clampScore, perCell, tagOf } from "./cells.ts";
import { specOf } from "./forms.ts";
import { acfPeaks, autocorr, isBimodal } from "./shape.ts";
import type { Detector } from "./types.ts";

// Per-cell detectors on frame rhythm: periodicity, rare slow frames, refresh locking.

export const periodic: Detector = perCell(
  "periodic",
  "Frame time repeats every few frames",
  f => {
    const x = f.c.runs[0]?.map(Math.log) ?? [];
    const peaks = acfPeaks(autocorr(x, 60), 0.35);
    if (peaks.length === 0 || f.cv <= 0.1) return [];
    const best = Math.max(...peaks.map(p => p.v));
    const lag = peaks.find(p => p.v >= 0.9 * best)?.lag ?? 0;
    return [
      {
        kind: "periodic",
        score: best,
        reason: `${tagOf(f.c)}: frame time repeats every ~${lag} frames (autocorrelation ${best.toFixed(2)})`,
        spec: specOf("trace", [f.c.session.id], {
          focus: cellFocus(f.c, [
            eq("run", "1"),
            { col: "index", op: "<", value: "200" },
          ]),
          steps: { keep: cellKeep(f.c), compare: "none" },
        }),
      },
    ];
  },
);

export const tail: Detector = perCell("tail", "Rare slow frames", f => {
  if (isBimodal(f.states)) return [];
  const r = quantile(f.all, 0.99) / f.p50;
  if (r <= 3) return [];
  return [
    {
      kind: "tail",
      score: clampScore(Math.log10(r)) * 0.8,
      reason: `${tagOf(f.c)}: rare slow frames, p99 is x${r.toFixed(1)} the median`,
      spec: specOf("ranges", [f.c.session.id], {
        logX: true,
        logY: false,
        focus: cellFocus(f.c),
        steps: {
          keep: cellKeep(f.c),
          group: "name",
          compare: "none",
        },
      }),
    },
  ];
});

const refreshes = (v: number): number => v / REFRESH_MS;

export const vsync: Detector = perCell(
  "vsync",
  "Frames locked to whole refreshes",
  f => {
    if (f.c.session.capHz <= 0) return [];
    const ks = f.all.map(v => Math.max(1, Math.round(refreshes(v))));
    const total = ks.reduce((a, v) => a + v, 0);
    const slow = ks.filter(k => k >= 2).reduce((a, v) => a + v, 0) / total;
    const long = f.all.filter(v => v > 25);
    const locked = long.filter(
      v => Math.abs(refreshes(v) - Math.round(refreshes(v))) < 0.15,
    );
    const near = locked.length / Math.max(1, long.length);
    if (slow <= 0.4 || near <= 0.5) return [];
    return [
      {
        kind: "vsync",
        score: slow * near,
        reason: `${tagOf(f.c)}: ${(slow * 100).toFixed(0)}% of the time is in frames of 2+ refreshes, locked to whole refreshes`,
        spec: specOf("hist", [f.c.session.id], {
          title: "How many refreshes each frame took",
          encode: { x: "refreshes", color: "name" },
          steps: {
            keep: cellKeep(f.c),
            group: "name",
            compare: "none",
          },
          logX: false,
          logY: false,
          focus: cellFocus(f.c),
        }),
      },
    ];
  },
);
