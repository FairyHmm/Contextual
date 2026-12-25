import type { ExploreSession } from "../results/session.ts";
import { growth } from "../stats/compare.ts";
import { clampScore, perSession, where } from "./cells.ts";
import { curveMedian, curves, sortedNs } from "./curves.ts";
import { specOf } from "./forms.ts";
import type { Detector, Suggestion } from "./types.ts";

// Sweep detectors: they read the per-run summary table as curves over N.

type Curve = Map<number, number[]>;

/** How often two methods swap order along N (differences under 12% ignored). */
function flipsBetween(a: Curve, b: Curve): number {
  const ns = sortedNs(a).filter(n => b.has(n));
  if (ns.length < 3) return 0;
  let flips = 0;
  let last = 0;
  for (const n of ns) {
    const d = Math.log(curveMedian(a, n) / curveMedian(b, n));
    if (!Number.isFinite(d) || Math.abs(d) < 0.12) continue;
    if (last !== 0 && Math.sign(d) !== last) flips++;
    last = Math.sign(d);
  }
  return flips;
}

function countFlips(cv: Map<string, Curve>): {
  total: number;
  by: Map<string, number>;
} {
  const entries = [...cv.entries()];
  const by = new Map<string, number>();
  let total = 0;
  for (const [i, [na, ca]] of entries.entries()) {
    for (const [nb, cb] of entries.slice(i + 1)) {
      const f = flipsBetween(ca, cb);
      if (f === 0) continue;
      total += f;
      by.set(na, (by.get(na) ?? 0) + f);
      by.set(nb, (by.get(nb) ?? 0) + f);
    }
  }
  return { total, by };
}

function crossingOf(s: ExploreSession): Suggestion[] {
  const { total, by } = countFlips(curves(s, "frame"));
  if (total < 2) return [];
  const top = [...by.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(e => e[0]);
  return [
    {
      kind: "crossing",
      score: clampScore(total / 6),
      reason: `${where(s)}: ${total} rank reversals between methods as N grows (most involved: ${top.slice(0, 3).join(", ")})`,
      spec: specOf("line", [s.id], {
        focus: [{ col: "name", op: "in", value: top.join(",") }],
      }),
    },
  ];
}

export const crossing: Detector = perSession(
  "crossing",
  "Methods swap places as N grows",
  crossingOf,
);

interface Scaling {
  readonly slopes: number[];
  /** Exponent over the whole sweep. */
  readonly total: number;
  /** Largest change of exponent between neighbouring segments. */
  readonly knee: number;
  readonly last: number;
}

function scalingOf(m: Curve): Scaling | null {
  if (m.size < 3) return null;
  const cu = sortedNs(m).map(n => [n, curveMedian(m, n)] as const);
  if (cu.some(p => !(p[1] > 0))) return null;
  const slopes = cu.slice(1).map((b, i) => growth(cu[i] ?? b, b));
  const first = cu[0];
  const last = cu[cu.length - 1];
  if (first === undefined || last === undefined) return null;
  const jumps = slopes.slice(1).map((v, i) => Math.abs(v - (slopes[i] ?? 0)));
  return {
    slopes,
    total: growth(first, last),
    knee: jumps.length > 0 ? Math.max(...jumps) : 0,
    last: last[1],
  };
}

function scalingSuggestions(
  s: ExploreSession,
  nm: string,
  sc: Scaling,
): Suggestion[] {
  const spec = specOf("slope", [s.id], {
    focus: [{ col: "name", op: "=", value: nm }],
  });
  const at = `${nm} (${where(s)})`;
  const out: Suggestion[] = [];
  if (sc.slopes.length >= 3 && sc.knee > 0.75 && sc.last > 5) {
    const range = `${Math.min(...sc.slopes).toFixed(2)} to ${Math.max(...sc.slopes).toFixed(2)}`;
    out.push({
      kind: "knee",
      score: clampScore(sc.knee / 1.2),
      reason: `${at}: scaling exponent changes from ${range} along N`,
      spec,
    });
  }
  if (sc.total < 0.12 && sc.last > 15)
    out.push({
      kind: "flat",
      score: clampScore(sc.last / 40),
      reason: `${at}: cost ${sc.last.toFixed(0)} ms barely depends on N (exponent ${sc.total.toFixed(2)})`,
      spec,
    });
  if (sc.total > 1.3 && sc.last > 20)
    out.push({
      kind: "steep",
      score: clampScore(sc.total / 1.4),
      reason: `${at}: superlinear, exponent ${sc.total.toFixed(2)}`,
      spec,
    });
  return out;
}

/** Capped sessions plateau at the refresh budget, so only uncapped ones scale. */
export const scaling: Detector = perSession(
  "scaling",
  "Scaling exponent: knee, flat or steep",
  s => {
    if (s.capHz > 0) return [];
    const cv = curves(s, "frame");
    return [...cv.keys()].flatMap(nm => {
      const sc = scalingOf(cv.get(nm) ?? new Map());
      return sc === null ? [] : scalingSuggestions(s, nm, sc);
    });
  },
);
