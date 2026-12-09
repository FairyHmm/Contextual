// The `--method` filter: one flag, three token shapes.
//
//   html            every method of that variant
//   html/translate  one variant's one method
//   translate       that name in every variant that has it
//
// Gating is declarative: a method's `requires` map names the URL params it
// needs and the values it accepts, so a new option never touches this file.

import { type RunParams, parseParams } from "../src/app/params.ts";
import { type Drop, type Entry, list } from "./lib.ts";

type MethodRef =
  | { kind: "variant"; variant: string }
  | { kind: "pinned"; variant: string; name: string }
  | { kind: "name"; name: string };

/**
 * Classifies a token: `a/b` is pinned, a known method is a name, else a
 * variant.
 */
const parse = (token: string, names: Set<string>): MethodRef => {
  const slash = token.indexOf("/");
  if (slash >= 0) {
    return {
      kind: "pinned",
      variant: token.slice(0, slash),
      name: token.slice(slash + 1),
    };
  }
  return names.has(token)
    ? { kind: "name", name: token }
    : { kind: "variant", variant: token };
};

/** Formats a reference back as it was written, for error messages. */
const text = (ref: MethodRef): string => {
  if (ref.kind === "variant") return ref.variant;
  if (ref.kind === "pinned") return `${ref.variant}/${ref.name}`;
  return ref.name;
};

/** Does this entry match one token? */
const matches = (entry: Entry, ref: MethodRef): boolean => {
  if (ref.kind === "variant") return ref.variant === entry.variant;
  if (ref.kind === "pinned") {
    return ref.variant === entry.variant && ref.name === entry.method;
  }
  return ref.name === entry.method;
};

export interface Selection {
  entries: Entry[];
  /** Bare method names that spanned more than one variant, e.g. `translate`. */
  shared: string[];
  /** Why methods were dropped: one entry per gated param. */
  dropped: Drop[];
}

/** The app's defaults for every param; gated values fall back to these. */
const DEFAULTS: RunParams = parseParams("");

const isParam = (param: string): param is keyof RunParams => param in DEFAULTS;

const defaultValue = (param: string): string => {
  if (!isParam(param)) return "none";
  const value = DEFAULTS[param];
  return typeof value === "string" ? value : "none";
};

/**
 * Effective params for a run: `--motion` wins for the motion axis, otherwise
 * `--query`, then the app default (`none`, `line`, `circle`, …).
 */
function gateValues(flags: {
  motion?: string | undefined;
  query?: string | undefined;
}): (param: string) => string {
  const query = new URLSearchParams(flags.query ?? "");
  const cache = new Map<string, string>();
  return param => {
    const hit = cache.get(param);
    if (hit !== undefined) return hit;
    const value =
      param === "motion"
        ? (flags.motion ?? "line")
        : (query.get(param) ?? defaultValue(param));
    cache.set(param, value);
    return value;
  };
}

/** Narrows entries by the --method flag and the requested params. */
export function select(
  entries: Entry[],
  flags: {
    method?: string | undefined;
    query?: string | undefined;
    motion?: string | undefined;
  },
): Selection {
  const names = new Set(entries.map(e => e.method));
  const refs = list(flags.method).map(token => parse(token, names));

  const unknown = refs
    .filter(ref => !entries.some(e => matches(e, ref)))
    .map(ref => `method ${text(ref)}`);
  if (unknown.length > 0) {
    const have = entries.map(e => e.name).join(", ");
    throw new Error(`unknown ${unknown.join(", ")}. Available: ${have}`);
  }

  const picked = entries.filter(
    e => refs.length === 0 || refs.some(ref => matches(e, ref)),
  );

  const valueOf = gateValues(flags);
  const reasons = new Map<string, { value: string; names: string[] }>();
  const kept = picked.filter(entry => {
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
    return ok;
  });
  const dropped: Drop[] = [...reasons].map(([param, reason]) => ({
    param,
    value: reason.value,
    names: reason.names,
  }));

  // Only a bare method name can span variants.
  const shared = refs
    .filter((ref): ref is { kind: "name"; name: string } => ref.kind === "name")
    .flatMap(ref => {
      const hit = kept.filter(e => e.method === ref.name);
      const variants = new Set(hit.map(e => e.variant));
      return variants.size < 2 ? [] : [ref.name];
    });

  return { entries: kept, shared, dropped };
}
