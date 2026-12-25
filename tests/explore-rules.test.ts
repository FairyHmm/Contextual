import { describe, expect, it } from "vitest";

import { candidatesOf } from "../src/bench/core/findings/candidates.ts";
import {
  BUILTIN_DETECTORS,
  discover,
} from "../src/bench/core/findings/discover.ts";
import { marksForShape, shapeOf } from "../src/bench/core/findings/marks.ts";
import {
  type ChartSpec,
  DEFAULT_SPEC,
} from "../src/bench/core/findings/spec.ts";
import type { ExploreSession } from "../src/bench/core/results/session.ts";
import { planChart } from "../src/bench/site/charts/planner.ts";
import { joinSessions, perRun } from "../src/bench/site/charts/series.ts";
import { makeSession, series } from "./explore-fixtures.test-d.ts";

// What the explorer must always do, whatever chart is added. These fail while a
// rule is broken: fix the shared path, not the test.

const NAMES = ["2d/sprite", "html/translate"];
const NS = [100, 500, 1000];
const A = "line frames · bench-20261213-100000";
const B = "line frames · bench-20261213-110000";
const run = (id: string, scale: number): ExploreSession =>
  makeSession(id, {
    cells: NAMES.flatMap((name, k) =>
      NS.map(n => ({ name, n, frame: scale * (k + 1) * (n / 100) })),
    ),
    frames: NAMES.flatMap(name =>
      NS.map(n => ({
        name,
        n,
        runs: [series(200, i => (i % 2 ? 8 : 40))],
      })),
    ),
  });

const draw = (spec: ChartSpec, sessions: readonly ExploreSession[]) =>
  planChart(perRun(spec), joinSessions(sessions, spec.table));

const marksOf = (spec: ChartSpec, sessions: readonly ExploreSession[]) =>
  draw(spec, sessions).series.flatMap(s => s.marks);

describe("drawing never changes data", () => {
  const sessions = [run(A, 1), run(B, 1)];
  const others = marksForShape(shapeOf(DEFAULT_SPEC));
  const ids = (spec: ChartSpec) =>
    marksOf(spec, sessions)
      .map(m => m.key)
      .toSorted();
  it.each(others.map(d => d.kind))("lines and %s draw the same marks", kind => {
    expect(ids({ ...DEFAULT_SPEC, mark: kind })).toEqual(ids(DEFAULT_SPEC));
  });
});

describe("runs are never merged unnoticed", () => {
  const sessions = [run(A, 1), run(B, 1000)];
  const frameTimes = new Set(
    sessions.flatMap(s => s.cells.cols["frame"] ?? []).map(Number),
  );
  it.each(["line", "bar", "point"] as const)("%s", mark => {
    const drawn = marksOf({ ...DEFAULT_SPEC, mark }, sessions)
      .flatMap(m => [m.channels["y"]?.value])
      .filter(v => typeof v === "number");
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.filter(v => !frameTimes.has(v))).toEqual([]);
  });
});

describe("findings keep their context", () => {
  const sessions = [run(A, 1)];
  const { suggestions } = discover(sessions, BUILTIN_DETECTORS);
  it("finds something in the fixture", () => {
    expect(suggestions.length).toBeGreaterThan(0);
  });
  it("highlights some marks and keeps others", () => {
    const bare = suggestions.filter(s => {
      const marks = marksOf(s.spec, sessions);
      return !marks.some(m => m.focus) || marks.every(m => m.focus);
    });
    expect(bare.map(s => s.reason)).toEqual([]);
  });
});

describe("candidates are readable", () => {
  it("never uses run as an axis", () => {
    // give the rows two runs, fewer than the N steps,, as a real session has
    const one = run(A, 1);
    const runs = Array.from({ length: one.cells.n }, (_, i) => (i % 2) + 1);
    const cells = { ...one.cells, cols: { ...one.cells.cols, run: runs } };
    const used = candidatesOf([{ ...one, cells }]).flatMap(c => [
      c.spec.encode.x,
      c.spec.encode.y,
    ]);
    expect(used).not.toContain("run");
  });
});
