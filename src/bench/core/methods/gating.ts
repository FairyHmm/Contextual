import { parseParams } from "../../../app/params";
import { stageQuery } from "../../../app/stage-url.ts";
import { IMPLEMENTATIONS } from "../../../render/index";
import { type Drop, type Entry, entriesOf } from "./entries.ts";
import { type BenchOptions, benchQuery } from "./protocol.ts";

// Method gating and the runner's option logic, kept pure (no DOM): which
// entries exist, which a motion/query combination gates out, and the stage URL
// each config runs under.

/** Every implemented method, defaults first within each variant. */
export function runnerEntries(): Entry[] {
  return entriesOf(IMPLEMENTATIONS);
}

const DEFAULTS = parseParams("");

const isParam = (param: string): param is keyof typeof DEFAULTS =>
  param in DEFAULTS;

const defaultValue = (param: string): string => {
  if (!isParam(param)) return "none";
  const value = DEFAULTS[param];
  return typeof value === "string" ? value : "none";
};

/** Effective params for gating: motion flag, then query, then app default. */
function gateValues(
  motion: string | undefined,
  query: string | undefined,
): (param: string) => string {
  const parsed = new URLSearchParams(query ?? "");
  return param => {
    if (param === "motion") return motion ?? defaultValue(param);
    return parsed.get(param) ?? defaultValue(param);
  };
}

export interface Gated<T extends Entry = Entry> {
  kept: T[];
  /** One note per gated param that dropped methods. */
  dropped: Drop[];
}

/** Drops entries whose supports map rejects the requested motion/query. */
export function gateEntries<T extends Entry>(
  entries: readonly T[],
  motion: string | undefined,
  query: string | undefined,
): Gated<T> {
  const valueOf = gateValues(motion, query);
  const reasons = new Map<string, { value: string; names: string[] }>();
  const kept: T[] = [];
  for (const entry of entries) {
    let ok = true;
    for (const [param, allowed] of Object.entries(entry.requires)) {
      const value = valueOf(param);
      if (allowed.includes(value)) continue;
      ok = false;
      const reason = reasons.get(param);
      if (reason === undefined) {
        reasons.set(param, { value, names: [entry.name] });
      } else {
        reason.names.push(entry.name);
      }
    }
    if (ok) kept.push(entry);
  }
  return {
    kept,
    dropped: [...reasons].map(([param, reason]) => ({ param, ...reason })),
  };
}

/**
 * Stage URL for one config: the runner's own keys overwrite the extra query,
 * blocking a second bench protocol or variant.
 */
export function stageUrl(
  entry: Entry,
  cfg: {
    n: number;
    motion: string;
    query: string;
    bench: BenchOptions;
  },
): string {
  const search = new URLSearchParams(cfg.query);
  stageQuery(
    {
      variant: entry.variant,
      method: entry.method,
      n: cfg.n,
      motion: cfg.motion,
    },
    search,
  );
  benchQuery(cfg.bench, search);
  return `/?${search.toString()}`;
}
