import type { ChartSpec, Encoding } from "../../core/findings/spec.ts";
import { sessionName } from "../../core/results/labels.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import { type Table, concatTables, textCol } from "../../core/results/table.ts";
import { groupBy } from "../../core/stats/group.ts";

// Different runs are never folded into one line or bar. `series` is the method
// name, plus the run when the cell has several, plus when the session ran if
// another chosen session has that method too.

export function joinSessions(
  chosen: readonly ExploreSession[],
  table: "cells" | "frames",
): Table {
  const owners = groupBy(
    chosen.flatMap(s => {
      const t = s[table];
      return t.n === 0
        ? []
        : [...new Set(textCol(t, "name"))].map(m => ({ m, id: s.id }));
    }),
    o => o.m,
  );
  return concatTables(
    chosen.map(s => {
      const t = s[table];
      const name = textCol(t, "name");
      const tag = textCol(t, "tag");
      const run = textCol(t, "run");
      const runs = new Map<string, Set<string>>();
      for (let i = 0; i < name.length; i++) {
        const m = name[i] ?? "";
        const set = runs.get(m) ?? new Set<string>();
        set.add(run[i] ?? "");
        runs.set(m, set);
      }
      const when = tag.map(value => sessionName(value).when);
      const series = name.map((m, i) => {
        const own = owners.get(m) ?? [];
        const collide = own.length > 1;
        const sameWhen =
          collide &&
          new Set(
            chosen
              .filter(x => own.some(o => o.id === x.id))
              .map(x => sessionName(x.label).when),
          ).size < own.length;
        const label = sameWhen ? s.id : when[i] || s.id;
        const base = collide ? `${m} · ${label}` : m;
        const multiRun = (runs.get(m)?.size ?? 0) > 1;
        const r = run[i] ?? "";
        return multiRun && r !== "" ? `${base} · run ${r}` : base;
      });
      return { ...t, cols: { ...t.cols, series } };
    }),
  );
}

/**
 * Rewrites method-name channels to the disambiguated `series` column when the
 * chart aggregates rows. The decision follows the data steps, never the mark.
 */
const CHANNELS: readonly (keyof Encoding)[] = [
  "x",
  "y",
  "color",
  "shade",
  "size",
  "shape",
  "detail",
  "split",
  "panels",
  "source",
  "target",
];

export const perRun = (spec: ChartSpec): ChartSpec => {
  if (spec.steps.summarise === undefined) return spec;
  const enc = spec.encode;
  const patch: Partial<Record<keyof Encoding, string>> = {};
  for (const channel of CHANNELS) {
    if (enc[channel] === "name") patch[channel] = "series";
  }
  const steps =
    spec.steps.group === "name"
      ? { ...spec.steps, group: "series" }
      : spec.steps;
  if (Object.keys(patch).length === 0 && steps === spec.steps) return spec;
  return { ...spec, encode: { ...enc, ...patch }, steps };
};
