import type { ExploreSession } from "../results/session.ts";
import { clampScore, perSession, where } from "./cells.ts";
import { curveMedian, curves, sortedNs } from "./curves.ts";
import { specOf } from "./forms.ts";
import type { Detector, Suggestion } from "./types.ts";

// Sweep detector: methods whose time is almost all JS or almost all browser.

/** (method, median per-run JS share) at the largest N, for extreme splits. */
function extremeShares(s: ExploreSession): [string, number][] {
  const jsShares = curves(s, "jsShare");
  const out: [string, number][] = [];
  for (const [nm, m] of curves(s, "frame")) {
    const top = sortedNs(m).pop();
    if (top === undefined) continue;
    const fr = curveMedian(m, top);
    const share = curveMedian(jsShares.get(nm), top);
    if (fr > 15 && (share < 0.03 || share > 0.95)) out.push([nm, share]);
  }
  return out;
}

function attributionOf(s: ExploreSession): Suggestion[] {
  const ext = extremeShares(s);
  if (ext.length < 2) return [];
  const over = ext.filter(e => e[1] > 1).length;
  const eg = ext
    .slice(0, 3)
    .map(e => `${e[0]} ${(e[1] * 100).toFixed(0)}% JS`)
    .join("; ");
  const quirk = over > 0 ? `; ${over} report JS above 100% of the frame` : "";
  return [
    {
      kind: "attribution",
      score: clampScore(ext.length / 4),
      reason: `${where(s)}: ${ext.length} methods are almost entirely JS or entirely browser time at the largest N (${eg})${quirk}`,
      spec: specOf("bars", [s.id], {
        focus: [{ col: "name", op: "in", value: ext.map(e => e[0]).join(",") }],
        steps: {
          keep: [{ col: "n", op: "top", value: "" }],
          summarise: { measure: ["js", "browser"], stat: "median" },
          compare: "none",
        },
      }),
    },
  ];
}

export const attribution: Detector = perSession(
  "attribution",
  "Time is almost all JS or all browser",
  attributionOf,
);
