import type { CustomDefs } from "../../core/findings/definitions.ts";
import { withTable } from "../../core/findings/preset.ts";
import type { ChartSpec } from "../../core/findings/spec.ts";
import { isRecord } from "../../core/results/guard.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import { groupBy } from "../../core/stats/group.ts";
import { type Filter, eq, rowsWhere } from "../../core/stats/query.ts";
import { joinSessions } from "../charts/series.ts";
import type { ChartOption } from "../drawing/option.ts";
import { previewOption } from "../drawing/preview.ts";

// Card metadata, preview options and one-card-per-story merging.
export interface Card {
  readonly key: string;
  readonly thumbKey: string;
  readonly title: string;
  readonly note: boolean;
  readonly option: ChartOption;
  readonly spec: ChartSpec;
  readonly kind: string;
  readonly score: number;
  /** Findings keep their detector kind in the story key. */
  readonly detector?: boolean;
  readonly select: () => void;
  readonly open: (spec: ChartSpec, title?: string) => void;
}
export interface PreviewEnv {
  readonly sessions: readonly ExploreSession[];
  readonly defs: CustomDefs;
}
type Made = Omit<Card, "key" | "thumbKey" | "option" | "spec">;

const signature = (s: ChartSpec): string =>
  [s.table, s.encode, s.steps, s.mark, s.layout, s.logX, s.logY]
    .map(v => (typeof v === "string" ? v : JSON.stringify(v)))
    .join("|");
const thumbKeyOf = (key: string, spec: ChartSpec): string =>
  `${key}|${spec.sessions.join(",")}|${signature(spec)}`;

export function cardsFor<Entry>(
  entries: readonly Entry[],
  keyOf: (entry: Entry) => string,
  specOf: (entry: Entry) => ChartSpec,
  env: PreviewEnv,
  make: (entry: Entry) => Made,
): Card[] {
  return entries.flatMap(entry => {
    const raw = specOf(entry);
    const chosen = env.sessions.filter(s => raw.sessions.includes(s.id));
    const spec = withTable(raw, chosen);
    const option = previewOption(spec, env.sessions, env.defs);
    if (option === null) return [];
    const key = keyOf(entry);
    return [
      { ...make(entry), key, thumbKey: thumbKeyOf(key, spec), option, spec },
    ];
  });
}

const filterKey = (f: Filter): string => `${f.col}|${f.op}|${f.value}`;
const isExtreme = (f: Filter): boolean => f.op === "top" || f.op === "common";
const unique = <T>(items: readonly T[]): T[] => [...new Set(items)];

const valueFilter = (col: string, vals: readonly string[]): Filter =>
  vals.length === 1
    ? eq(col, vals[0] ?? "")
    : { col, op: "in", value: vals.join(",") };

const stable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stable);
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) out[key] = stable(value[key]);
  return out;
};

const storyKey = (card: Card): string => {
  const keep = (card.spec.steps.keep ?? [])
    .filter(f => f.col !== "n" && f.col !== "family")
    .sort((a, b) => filterKey(a).localeCompare(filterKey(b)));
  const base: ChartSpec = {
    ...card.spec,
    form: "",
    title: "",
    sessions: [...card.spec.sessions].sort(),
    focus: [],
    steps: { ...card.spec.steps, keep },
  };
  const kind = card.detector === true ? card.kind : "";
  return `${kind}|${JSON.stringify(stable(base))}`;
};

const valuesOf = (filters: readonly Filter[], col: string): string[] => [
  ...new Set(
    filters
      .filter(f => f.col === col && (f.op === "=" || f.op === "in"))
      .flatMap(f => f.value.split(","))
      .map(v => v.trim())
      .filter(v => v !== ""),
  ),
];

const mergeFilters = (
  cards: readonly Card[],
  cols: readonly string[],
): Filter[] => {
  const grouped = cols.flatMap(col => {
    const vals = unique(cards.flatMap(c => valuesOf(c.spec.focus, col)));
    return vals.length === 0 ? [] : [valueFilter(col, vals)];
  });
  const rest = new Map<string, Filter>();
  for (const c of cards)
    for (const f of c.spec.focus)
      if (!cols.includes(f.col)) rest.set(filterKey(f), f);
  return [...grouped, ...rest.values()];
};

const listOf = (xs: readonly string[]): string =>
  xs.length <= 1
    ? (xs[0] ?? "")
    : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

const nOf = (card: Card, env?: PreviewEnv): string[] => {
  const keep = card.spec.steps.keep ?? [];
  const explicit = valuesOf(keep, "n");
  if (env === undefined) return explicit;
  if (!keep.some(f => f.col === "n" && isExtreme(f))) return explicit;
  const chosen = env.sessions.filter(s => card.spec.sessions.includes(s.id));
  const t = joinSessions(chosen, card.spec.table);
  const col = t.cols["n"] ?? [];
  const resolved = rowsWhere(t, keep).map(i => String(col[i] ?? ""));
  return [...explicit, ...resolved.filter(v => v !== "")];
};

const mergeGroup = (cards: readonly Card[], env?: PreviewEnv): Card => {
  const base = cards.reduce((best, c) => (c.score > best.score ? c : best));
  if (cards.length === 1) return base;
  const all = cards.flatMap(c => c.spec.steps.keep ?? []);
  const valuesFor = (col: string): string[] => [
    ...new Set(
      cards.flatMap(c => [
        ...(col === "n" ? nOf(c, env) : valuesOf(c.spec.steps.keep ?? [], col)),
        ...valuesOf(c.spec.focus, col),
      ]),
    ),
  ];
  const ns = valuesFor("n").sort((a, b) => Number(a) - Number(b));
  const families = valuesFor("family");
  const names = unique(cards.flatMap(c => valuesOf(c.spec.focus, "name")));
  const rest = all
    .filter(f => f.col !== "n" && f.col !== "family")
    .map(f => [filterKey(f), f] as const);
  const keep: Filter[] = [...new Map(rest).values()];
  if (ns.length > 0) keep.push(valueFilter("n", ns));
  else {
    const top = all.find(f => f.col === "n" && isExtreme(f));
    if (top !== undefined) keep.push(top);
  }
  if (families.length > 0) keep.push(valueFilter("family", families));
  const focusCols = unique(cards.flatMap(c => c.spec.focus.map(f => f.col)));
  const sessions = unique(cards.flatMap(c => c.spec.sessions));
  const spec: ChartSpec = {
    ...base.spec,
    sessions,
    steps: { ...base.spec.steps, keep },
    focus: mergeFilters(cards, focusCols),
  };
  const nsText = ns.map(v =>
    Number.isFinite(Number(v)) ? Number(v).toLocaleString("en") : v,
  );
  const clauses = [
    ns.length > 1 ? `at N = ${listOf(nsText)}` : "",
    families.length > 1 ? `for family ${listOf(families)}` : "",
    names.length > 1 && names.length <= 5 ? `for ${listOf(names)}` : "",
  ].filter(v => v !== "");
  const title =
    clauses.length === 0 ? base.title : `${base.title} (${clauses.join("; ")})`;
  const option =
    env === undefined
      ? base.option
      : (previewOption(spec, env.sessions, env.defs) ?? base.option);
  const key = storyKey({ ...base, spec });
  return {
    ...base,
    key,
    thumbKey: thumbKeyOf(key, spec),
    title,
    spec,
    option,
    select: () => {
      base.open(spec, title);
    },
  };
};

/** One card per story: spec without focus/N/family/session order, plus kind. */
export function worthShowing(cards: readonly Card[], env?: PreviewEnv): Card[] {
  const groups = groupBy(cards, storyKey);
  return [...groups.values()].map(list => mergeGroup(list, env));
}
