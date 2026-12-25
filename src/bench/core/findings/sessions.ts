import { sessionName } from "../results/labels.ts";
import type { ExploreSession } from "../results/session.ts";
import { at, numCol, textCol } from "../results/table.ts";
import { median } from "../stats/math.ts";
import { eq } from "../stats/query.ts";
import { clampScore } from "./cells.ts";
import { specOf } from "./forms.ts";
import type { Detector, Suggestion } from "./types.ts";

// Cross-session detector: the same method at the same N, under the same
// motion and mode, measured in more than one session. A large gap means the
// sessions differ in something the logs do not record (conditions, code,
// machine state), which is itself worth a chart.

interface Bucket {
  readonly name: string;
  readonly motion: string;
  /** N -> session id -> frame times of every run. */
  readonly byN: Map<number, Map<string, number[]>>;
}

function bucketOf(
  byName: Map<string, Map<string, Map<string, Bucket>>>,
  name: string,
  motion: string,
  mode: string,
): Bucket {
  let byMotion = byName.get(name);
  if (byMotion === undefined) {
    byMotion = new Map();
    byName.set(name, byMotion);
  }
  let byMode = byMotion.get(motion);
  if (byMode === undefined) {
    byMode = new Map();
    byMotion.set(motion, byMode);
  }
  let bucket = byMode.get(mode);
  if (bucket === undefined) {
    bucket = { name, motion, byN: new Map() };
    byMode.set(mode, bucket);
  }
  return bucket;
}

/** Groups cells by (method, motion, mode), then N, then session. */
function collect(sessions: readonly ExploreSession[]): Bucket[] {
  const byName = new Map<string, Map<string, Map<string, Bucket>>>();
  for (const s of sessions) {
    const name = textCol(s.cells, "name");
    const n = numCol(s.cells, "n");
    const motion = textCol(s.cells, "motion");
    const mode = textCol(s.cells, "mode");
    const frame = numCol(s.cells, "frame");
    for (let i = 0; i < s.cells.n; i++) {
      const bucket = bucketOf(
        byName,
        name[i] ?? "",
        motion[i] ?? "",
        mode[i] ?? "",
      );
      const atN = at(n, i);
      let bySession = bucket.byN.get(atN);
      if (bySession === undefined) {
        bySession = new Map();
        bucket.byN.set(atN, bySession);
      }
      const a = bySession.get(s.id) ?? [];
      bySession.set(s.id, a);
      a.push(at(frame, i));
    }
  }
  const out: Bucket[] = [];
  for (const byMotion of byName.values())
    for (const byMode of byMotion.values()) out.push(...byMode.values());
  return out;
}

interface Group {
  readonly name: string;
  readonly motion: string;
  readonly ratios: number[];
  readonly ids: Set<string>;
}

/** Groups the disagreeing Ns of each (method, motion, mode) bucket. */
function disagreements(sessions: readonly ExploreSession[]): Group[] {
  const out: Group[] = [];
  for (const bucket of collect(sessions)) {
    const ratios: number[] = [];
    const ids = new Set<string>();
    for (const m of bucket.byN.values()) {
      if (m.size < 2) continue;
      const meds = [...m.entries()].map(([id, a]) => [id, median(a)] as const);
      const hi = Math.max(...meds.map(x => x[1]));
      const lo = Math.min(...meds.map(x => x[1]));
      if (lo < 3 || hi / lo < 1.4) continue;
      ratios.push(hi / lo);
      for (const [id] of meds) ids.add(id);
    }
    if (ratios.length > 0)
      out.push({ name: bucket.name, motion: bucket.motion, ratios, ids });
  }
  return out;
}

function suggestionOf(
  g: Group,
  sessions: readonly ExploreSession[],
): Suggestion {
  const r = Math.max(...g.ratios);
  const ids = [...g.ids];
  const names = ids.map(id => {
    const s = sessions.find(x => x.id === id);
    if (s === undefined) return id;
    const n = sessionName(s.label);
    return n.when === "" ? n.title : n.when;
  });
  return {
    kind: "session-drift",
    score: clampScore(Math.log2(r) / 1.5) * Math.min(1, g.ratios.length / 3),
    reason: `${g.name} (${g.motion}): same method and N differ up to x${r.toFixed(1)} between sessions (${names.join(", ")}), at ${g.ratios.length} Ns; conditions or code may differ`,
    spec: specOf("scatter", ids, {
      table: "cells",
      title: "Each session side by side",
      encode: { x: "session", y: "frame", color: "n" },
      focus: [eq("name", g.name), eq("motion", g.motion)],
    }),
  };
}

export const sessionDrift: Detector = {
  id: "session-drift",
  title: "Same method and N differ between sessions",
  run: ctx =>
    disagreements(ctx.sessions)
      .filter(g => g.ratios.length >= 2)
      .map(g => suggestionOf(g, ctx.sessions)),
};
