import { pickCandidates } from "../../core/findings/pick.ts";
import { tableForSpec } from "../../core/findings/preset.ts";
import type { Candidate } from "../../core/findings/schema.ts";
import { visibleScore } from "../../core/findings/visible.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import type { Table } from "../../core/results/table.ts";
import { thin } from "../drawing/preview.ts";
import { planChart } from "./planner.ts";
import { joinSessions, perRun } from "./series.ts";

// Score candidate charts on their shaped marks (crossings, separation, jumps,
// clusters) before picking one of every mark, best first.

const ranked = new Map<string, Candidate[]>();

export function rankCandidates(
  sessions: readonly ExploreSession[],
  list: readonly Candidate[],
): Candidate[] {
  if (sessions.length === 0) return [];
  const key = sessions.map(s => `${s.id}:${s.cells.n}:${s.frames.n}`).join(",");
  const cached = ranked.get(key);
  if (cached !== undefined) return cached;
  const tables = new Map<"cells" | "frames", Table>();
  const table = (kind: "cells" | "frames"): Table => {
    const hit = tables.get(kind);
    if (hit !== undefined) return hit;
    const small = sessions.map(s => ({
      ...s,
      [kind]: thin(s[kind]),
    }));
    const t = thin(joinSessions(small, kind));
    tables.set(kind, t);
    return t;
  };
  const scores = new Map<Candidate, number>();
  for (const c of list) {
    try {
      const kind = tableForSpec(c.spec, sessions);
      const spec = kind === c.spec.table ? c.spec : { ...c.spec, table: kind };
      const plan = planChart(perRun(spec), table(kind));
      scores.set(c, visibleScore(plan));
    } catch {
      scores.set(c, Number.NEGATIVE_INFINITY);
    }
  }
  const out = pickCandidates(
    list.filter(c => Number.isFinite(scores.get(c) ?? -Infinity)),
    Infinity,
    c => scores.get(c) ?? 0,
  );
  if (ranked.size > 40) ranked.clear();
  ranked.set(key, out);
  return out;
}
