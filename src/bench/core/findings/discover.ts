import { isRecord, messageOf } from "../results/guard.ts";
import type { ExploreSession } from "../results/session.ts";
import { attribution } from "./attribution.ts";
import {
  type CodeDef,
  type CustomDefs,
  removeDef,
  replaceDef,
  str,
} from "./definitions.ts";
import { comb, determinism, drift, multimodal } from "./distribution.ts";
import { normalizeSpec } from "./normalize.ts";
import { periodic, tail, vsync } from "./rhythm.ts";
import { HELPERS, compileFn } from "./sandbox.ts";
import { sessionDrift } from "./sessions.ts";
import { crossing, scaling } from "./sweeps.ts";
import { threshold } from "./threshold.ts";
import { type Detector, type Suggestion, suggestionKey } from "./types.ts";

// View discovery: each detector scans sessions for one generic shape and
// returns suggestions (score, evidence sentence, ready-to-open view). Detectors
// are open/user-defined (definitions.ts); charts can always be built by hand.

function suggestionOf(raw: unknown, id: string): Suggestion[] {
  if (!isRecord(raw)) return [];
  const { score, reason } = raw;
  if (typeof score !== "number" || typeof reason !== "string") return [];
  return [
    {
      kind: str(raw["kind"]) || id,
      score,
      reason,
      spec: normalizeSpec(raw["spec"]),
    },
  ];
}

/** A Detector from the user's function body `(ctx, h) => Suggestion[]`. */
export function compileDetector(def: CodeDef): Detector {
  const fn = compileFn(["ctx", "h"], def.code);
  return {
    id: def.id,
    title: def.title,
    run: ctx => {
      const out = fn(ctx, HELPERS);
      if (!Array.isArray(out))
        throw new Error("a detector must return an array of suggestions");
      return out.flatMap(o => suggestionOf(o, def.id));
    },
  };
}

export function saveDetector(
  defs: CustomDefs,
  id: string,
  code: string,
): CustomDefs {
  const def: CodeDef = { id, title: id, code };
  compileDetector(def);
  return { ...defs, detectors: replaceDef(defs.detectors, def) };
}

export function removeDetector(defs: CustomDefs, id: string): CustomDefs {
  return { ...defs, detectors: removeDef(defs.detectors, id) };
}

export const BUILTIN_DETECTORS: readonly Detector[] = [
  determinism,
  multimodal,
  comb,
  drift,
  periodic,
  tail,
  vsync,
  crossing,
  scaling,
  threshold,
  attribution,
  sessionDrift,
];

/** Below this a detector's hint is too weak to be worth a card. */
const MIN_SCORE = 0.3;

export interface Discovery {
  readonly suggestions: readonly Suggestion[];
  /** Detectors that threw: a broken custom one must not hide the rest. */
  readonly errors: readonly string[];
}

/** Called once per detector when timing was requested. */
type DiscoverTiming = (id: string, count: number, ms: number) => void;

/**
 * Runs the detectors, keeps the best `topPer` of each kind, best first.
 * `onTiming` observes each detector's pass so a CLI does not run them twice.
 */
export function discover(
  sessions: readonly ExploreSession[],
  detectors: readonly Detector[] = BUILTIN_DETECTORS,
  topPer = 4,
  onTiming?: DiscoverTiming,
): Discovery {
  const by = new Map<string, Suggestion[]>();
  const errors: string[] = [];
  for (const d of detectors) {
    const t0 = onTiming === undefined ? 0 : performance.now();
    let count = 0;
    try {
      const out = d.run({ sessions });
      count = out.length;
      for (const s of out) {
        if (!(s.score >= MIN_SCORE)) continue;
        const a = by.get(s.kind) ?? [];
        by.set(s.kind, a);
        a.push(s);
      }
    } catch (e) {
      errors.push(`${d.id}: ${messageOf(e)}`);
    }
    if (onTiming !== undefined) onTiming(d.id, count, performance.now() - t0);
  }
  const keep: Suggestion[] = [];
  for (const a of by.values())
    keep.push(...a.toSorted((x, y) => y.score - x.score).slice(0, topPer));
  const seen = new Set<string>();
  const unique = keep.filter(s => {
    const key = suggestionKey(s);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  unique.sort((x, y) => y.score - x.score);
  return { suggestions: unique, errors };
}

/** Built-in detectors plus the user's compiled ones, keeping compile errors. */
export function detectorsOf(defs: CustomDefs): {
  all: Detector[];
  errors: string[];
} {
  const all: Detector[] = [...BUILTIN_DETECTORS];
  const errors: string[] = [];
  for (const d of defs.detectors) {
    try {
      all.push(compileDetector(d));
    } catch (e) {
      errors.push(`${d.id}: ${messageOf(e)}`);
    }
  }
  return { all, errors };
}
