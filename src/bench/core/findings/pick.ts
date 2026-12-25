import type { Candidate } from "./schema.ts";
import type { ChartSpec, MarkKind } from "./spec.ts";

// Pick a varied set: best first, penalise repeated marks/column pairs, drop
// equal data, and keep one of every mark.

const dataKey = (s: ChartSpec): string =>
  [
    s.table,
    s.encode.x,
    Array.isArray(s.encode.y) ? s.encode.y.join("+") : s.encode.y,
    s.encode.color,
    s.encode.panels,
    s.encode.shade,
    s.encode.source,
    s.encode.target,
    s.steps.group,
    s.steps.summarise?.measure,
    s.steps.summarise?.stat,
    s.steps.compare,
  ].join("|");

const pairKey = (s: ChartSpec): string =>
  [
    s.table,
    s.encode.x,
    Array.isArray(s.encode.y) ? s.encode.y.join("+") : s.encode.y,
    s.encode.color,
    s.encode.panels,
  ].join("|");

const rawScore = (c: Candidate): number => {
  let score = 0;
  if ((c.spec.encode.color ?? "") !== "") score += 1.2;
  else if ((c.spec.encode.panels ?? "") !== "") score += 1.1;
  if (c.spec.steps.summarise !== undefined) score += 0.4;
  if (c.spec.steps.keep !== undefined && c.spec.steps.keep.length > 0)
    score += 0.1;
  return score;
};

export function pickCandidates(
  list: readonly Candidate[],
  limit = Infinity,
  scoreOf?: (c: Candidate) => number,
): Candidate[] {
  let left = list.map(candidate => ({
    candidate,
    score: rawScore(candidate) + (scoreOf?.(candidate) ?? 0),
  }));
  const out: Candidate[] = [];
  const pickedMarks = new Set<MarkKind>();
  const seen = new Set<string>();
  const pairs = new Map<string, number>();
  while (out.length < limit && left.length > 0) {
    left = left.toSorted(
      (a, b) =>
        b.score -
        (pairs.get(pairKey(b.candidate.spec)) ?? 0) * 0.4 -
        (a.score - (pairs.get(pairKey(a.candidate.spec)) ?? 0) * 0.4),
    );
    const next = left.shift();
    if (next === undefined) break;
    const { candidate } = next;
    if (pickedMarks.has(candidate.mark)) continue;
    const key = `${candidate.mark}|${dataKey(candidate.spec)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pickedMarks.add(candidate.mark);
    const pair = pairKey(candidate.spec);
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
    out.push(candidate);
  }
  return out;
}
