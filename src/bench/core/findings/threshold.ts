import type { ExploreSession } from "../results/session.ts";
import { perSession, where } from "./cells.ts";
import { curveMedian, curves, sortedNs } from "./curves.ts";
import { specOf } from "./forms.ts";
import type { Detector, Suggestion } from "./types.ts";

// Sweep detector: where methods fall below the 54 fps threshold.

function thresholdOf(s: ExploreSession): Suggestion[] {
  if (s.capHz <= 0) return [];
  const hits: [string, number | null][] = [];
  for (const [nm, m] of curves(s, "delivered")) {
    if (m.size < 3) continue;
    const hit = sortedNs(m).find(n => curveMedian(m, n) < 54);
    hits.push([nm, hit ?? null]);
  }
  const falling = hits.filter(h => h[1] !== null);
  if (falling.length === 0 || falling.length === hits.length) return [];
  const eg = falling
    .slice(0, 3)
    .map(h => `${h[0]} at N=${h[1]}`)
    .join("; ");
  return [
    {
      kind: "threshold",
      score: 0.6 + 0.15 * falling.length,
      reason: `${where(s)}: ${falling.length} of ${hits.length} methods fall below 54 fps within the sweep (${eg})`,
      spec: specOf("line", [s.id], {
        title: "Where methods fall off 60 fps",
        encode: { x: "n", y: "delivered", color: "name" },
        focus: [
          { col: "name", op: "in", value: falling.map(h => h[0]).join(",") },
        ],
        steps: {
          summarise: { measure: "delivered", stat: "median" },
          compare: "none",
        },
        logY: false,
      }),
    },
  ];
}

export const threshold: Detector = perSession(
  "threshold",
  "Where methods fall off 60 fps",
  thresholdOf,
);
