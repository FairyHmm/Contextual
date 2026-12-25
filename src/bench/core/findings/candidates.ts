import type { ExploreSession } from "../results/session.ts";
import {
  baseSpecFor,
  blank,
  catCols,
  colsOf,
  numCols,
  pickCat,
  pickX,
  pickY,
  withCategory,
  type Candidate,
  type Col,
} from "./schema.ts";

// Candidate charts: fill each mark's required slots with fitting columns from
// the loaded runs, then try one category in colour or in panels.

function groupCandidates(
  cells: readonly Col[],
  ids: readonly string[],
): Candidate[] {
  const x = pickX(cells);
  const y = pickY(cells);
  if (x === undefined || y === undefined) return [];
  const cat = pickCat(cells, 12);
  const out: Candidate[] = [];
  for (const mark of ["line", "area", "bar", "point", "radar"] as const) {
    const spec = baseSpecFor(mark, ids, {
      table: "cells",
      encode: { ...blank, x: x.name, y: y.name },
      steps: {
        summarise: { measure: y.name, stat: "median" },
        compare: "none",
      },
      logX: mark !== "radar",
      logY: mark !== "radar",
    });
    out.push(...withCategory(mark, spec, cat));
  }
  return out;
}

function frameCandidates(
  frames: readonly Col[],
  ids: readonly string[],
): Candidate[] {
  const fy = pickY(frames);
  const fcat = pickCat(frames, 24);
  if (fy === undefined || fcat === undefined) return [];
  const keep = [{ col: "n", op: "top" as const, value: "" }];
  const out: Candidate[] = [];
  for (const mark of ["box", "range"] as const) {
    const spec = baseSpecFor(mark, ids, {
      table: "frames",
      encode: { ...blank, x: fcat.name, y: fy.name },
      steps: { keep, group: fcat.name, compare: "none" },
      logX: false,
      logY: true,
    });
    out.push(...withCategory(mark, spec, undefined));
  }
  out.push({
    mark: "ridge",
    spec: baseSpecFor("ridge", ids, {
      table: "frames",
      encode: { ...blank, x: fy.name, color: fcat.name },
      steps: { keep, group: fcat.name, compare: "none" },
      logX: true,
      logY: false,
    }),
  });
  const cats = frames
    .filter(c => c.distinct >= 2 && c.distinct <= 12)
    .toSorted((a, b) => b.distinct - a.distinct);
  if (cats[0] !== undefined && cats[1] !== undefined) {
    const spec = baseSpecFor("cells", ids, {
      table: "frames",
      encode: { ...blank, x: cats[0].name, y: cats[1].name, shade: "rows" },
      logX: false,
      logY: false,
    });
    out.push(...withCategory("cells", spec, cats[2]));
  }
  const nums = numCols(frames).filter(c => c.distinct >= 2);
  if (nums[0] !== undefined && nums[1] !== undefined) {
    out.push({
      mark: "heat",
      spec: baseSpecFor("heat", ids, {
        table: "frames",
        encode: { ...blank, x: nums[0].name, y: nums[1].name, shade: "rows" },
        logX: true,
        logY: true,
      }),
    });
  }
  return out;
}

function flowCandidate(
  cells: readonly Col[],
  ids: readonly string[],
  y: Col | undefined,
): Candidate[] {
  const source = cells.find(c => c.name === "condition") ?? pickCat(cells, 12);
  const target = cells.find(c => c.name === "family") ?? pickCat(cells, 12);
  if (
    source === undefined ||
    target === undefined ||
    y === undefined ||
    catCols(cells).length === 0
  )
    return [];
  return [
    {
      mark: "link",
      spec: baseSpecFor("link", ids, {
        table: "cells",
        encode: {
          ...blank,
          y: y.name,
          source: source.name,
          target: target.name,
        },
        steps: {
          keep: [{ col: "n", op: "common", value: "" }],
          compare: "none",
        },
        logX: false,
        logY: false,
      }),
    },
  ];
}

export function candidatesOf(sessions: readonly ExploreSession[]): Candidate[] {
  if (sessions.length === 0) return [];
  const ids = sessions.map(s => s.id);
  const cells = colsOf(sessions, "cells");
  const frames = colsOf(sessions, "frames");
  return [
    ...groupCandidates(cells, ids),
    ...frameCandidates(frames, ids),
    ...flowCandidate(cells, ids, pickY(cells)),
  ];
}
