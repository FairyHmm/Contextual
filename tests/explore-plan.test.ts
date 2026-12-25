import { describe, expect, it } from "vitest";

import { DEFAULT_SPEC, MAX_GROUPS } from "../src/bench/core/findings/spec.ts";
import { planChart } from "../src/bench/site/charts/planner.ts";
import { makeSession } from "./explore-fixtures.test-d.ts";

// The generic chart planner: lines, strips, histograms/CDFs and group caps.

describe("planChart", () => {
  const cells = [100, 100, 500, 500].flatMap((n, i) =>
    ["a/x", "b/y"].map(name => ({
      name,
      n,
      frame: (i + 1) * (name === "a/x" ? 2 : 1),
    })),
  );
  const s = makeSession("s", { cells });
  const base = { ...DEFAULT_SPEC, sessions: ["s"], logX: false, logY: false };
  it("aggregates a line per colour group", () => {
    const p = planChart(
      {
        ...base,
        mark: "line",
        encode: { x: "n", y: "frame", color: "name" },
        agg: "median",
      },
      s.cells,
    );
    expect(p.series.map(x => x.name)).toEqual(["a/x", "b/y"]);
    expect(p.series[0]?.marks).toMatchObject([
      { x: 100, y: 3 },
      { x: 500, y: 7 },
    ]);
  });
  it("lays a strip out on category positions", () => {
    const p = planChart(
      { ...base, mark: "point", encode: { x: "name", y: "frame", color: "n" } },
      s.cells,
    );
    expect(p.xTicks).toEqual(["a/x", "b/y"]);
    expect(p.series).toHaveLength(2);
  });
  it("draws distributions as filled ridge and CDF lines", () => {
    const h = planChart(
      {
        ...base,
        mark: "ridge",
        encode: { x: "frame", color: "" },
        bins: 4,
      },
      s.cells,
    );
    expect(h.series[0]?.fill).toBe(true);
  });
  it("drops non-positive values on log axes and caps the groups", () => {
    const p = planChart(
      { ...base, mark: "point", encode: { x: "n", y: "js" }, logY: true },
      s.cells,
    );
    expect(p.series[0]?.marks.length).toBeGreaterThan(0);
    const many = makeSession("m", {
      cells: Array.from({ length: MAX_GROUPS + 3 }, (_, i) => ({
        name: `v/m${i}`,
        n: 100,
        frame: 1,
      })),
    });
    const q = planChart(
      { ...base, mark: "point", encode: { x: "n", y: "frame" } },
      many.cells,
    );
    expect(q.series).toHaveLength(MAX_GROUPS);
    expect(q.notes).toHaveLength(1);
  });
});
