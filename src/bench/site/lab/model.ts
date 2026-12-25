import { RUN_DEFAULTS } from "../../../app/params";
import type { Entry } from "../../core/methods/entries.ts";
import { gateEntries } from "../../core/methods/gating.ts";
import type { BenchRun } from "../../core/results/bench.ts";
import { groupBy } from "../../core/stats/group.ts";
import { median } from "../../core/stats/math.ts";
import { DEFAULT_CONDITIONS } from "./conditions.ts";

// Pure choices behind the lab screen: which methods exist under the chosen
// conditions, which one stands for each family, what a run measures, and the
// results table.

export const N_STEPS: readonly number[] = [
  100, 200, 500, 1000, 2000, 5000, 10000, 20000,
];
/** Families shown up front; the others sit behind "more families". */
export const MAIN_FAMILIES: readonly string[] = [
  "2d",
  "webgl2",
  "html",
  "svg-many",
  "svg-path",
];

const CONDITIONS: Readonly<Record<string, string>> = {
  motion: RUN_DEFAULTS.motion,
  ...DEFAULT_CONDITIONS,
};
/** Methods that exist to draw a condition itself: text on a path, glyph badges. */
const DRAWS_IT = new Set(["textpath", "glyphs"]);

/** Whether a method is tied to a condition that is switched on right now. */
function dedicated(e: Entry, motion: string, query: string): boolean {
  const q = new URLSearchParams(query);
  return Object.entries(e.requires).some(([param, allowed]) => {
    const base = CONDITIONS[param];
    if (base === undefined) return false;
    const value = param === "motion" ? motion : (q.get(param) ?? base);
    const list: readonly string[] = allowed;
    return value !== base && list.includes(value) && !list.includes(base);
  });
}

/**
 * Per family, the representative method for these conditions: drawer
 * (textpath/glyphs), else default, else first that works.
 */
export function familyPicks(
  entries: readonly Entry[],
  motion: string,
  query: string,
): Map<string, Entry> {
  const rank = (e: Entry): number => {
    if (DRAWS_IT.has(e.method) && dedicated(e, motion, query)) return 2;
    return e.def === true ? 1 : 0;
  };
  const out = new Map<string, Entry>();
  for (const e of gateEntries(entries, motion, query).kept) {
    const have = out.get(e.variant);
    if (have === undefined || rank(e) > rank(have)) out.set(e.variant, e);
  }
  return out;
}

/**
 * The names ticked at first: each main family's stand-in, plus any other
 * technique that only exists under these conditions (WAAPI, SMIL on orbit).
 */
export function startPicks(
  entries: readonly Entry[],
  motion: string,
  query: string,
): string[] {
  const stand = [...familyPicks(entries, motion, query).values()];
  const extra = gateEntries(entries, motion, query).kept.filter(
    e => !DRAWS_IT.has(e.method) && dedicated(e, motion, query),
  );
  return [...new Set([...stand, ...extra])]
    .filter(e => MAIN_FAMILIES.includes(e.variant))
    .map(e => e.name);
}

/**
 * Methods a run measures: picked method names, with families falling back to
 * their representative when all picks fail the current conditions.
 */
export function chosenEntries(
  entries: readonly Entry[],
  motion: string,
  query: string,
  picked: readonly string[],
): Entry[] {
  const kept = gateEntries(entries, motion, query).kept;
  const wanted = new Set(
    entries.filter(e => picked.includes(e.name)).map(e => e.variant),
  );
  const out = new Set(kept.filter(e => picked.includes(e.name)));
  for (const [family, e] of familyPicks(entries, motion, query)) {
    if (wanted.has(family) && ![...out].some(x => x.variant === family))
      out.add(e);
  }
  return kept.filter(e => out.has(e));
}

export interface ResultRow {
  readonly name: string;
  readonly frame: number;
  readonly js: number;
  readonly browser: number;
  readonly runs: number;
}

/**
 * One row per method (median over its repeats), fastest frame first, then least
 * JS.
 */
export function resultRows(results: readonly BenchRun[]): ResultRow[] {
  return [...groupBy(results, r => r.name)]
    .map(([name, mine]) => {
      return {
        name,
        frame: median(mine.map(r => r.frame)),
        js: median(mine.map(r => r.js)),
        browser: median(mine.map(r => r.browser)),
        runs: mine.length,
      };
    })
    .toSorted((a, b) => a.frame - b.frame || a.js - b.js);
}
