import { describe, expect, it } from "vitest";

import {
  applyColumns,
  compileColumn,
} from "../src/bench/core/findings/columns.ts";
import {
  EMPTY_DEFS,
  parseDefs,
} from "../src/bench/core/findings/definitions.ts";
import {
  BUILTIN_DETECTORS,
  compileDetector,
  discover,
} from "../src/bench/core/findings/discover.ts";
import { DEFAULT_SPEC } from "../src/bench/core/findings/spec.ts";
import { numCol } from "../src/bench/core/results/table.ts";
import { rowsWhere } from "../src/bench/core/stats/query.ts";
import { compilePlot } from "../src/bench/site/charts/plot.ts";
import {
  DETECTOR_TEMPLATE,
  PLOT_TEMPLATE,
} from "../src/bench/site/explorer/starters.ts";
import { loadDefs, saveDefs } from "../src/bench/site/storage/defs.ts";
import { makeSession, series } from "./explore-fixtures.test-d.ts";

// User extensions (columns, detectors, plots) and session loading.

const sess = makeSession("s", {
  frames: [{ name: "a/x", n: 1000, runs: [series(300, i => 10 + (i % 5))] }],
  cells: [{ name: "a/x", n: 1000, frame: 12, js: 3, browser: 9 }],
});

describe("custom columns", () => {
  it("computes a column from an expression over a row", () => {
    const s = applyColumns(sess, [
      {
        id: "g",
        table: "cells",
        name: "gap",
        expr: "r.frame - r.js - r.browser",
      },
    ]);
    expect(numCol(s.cells, "gap")).toEqual([0]);
    expect(s.frames.cols["gap"]).toBeUndefined();
  });
  it("gives NaN for a failing row and throws on bad syntax", () => {
    expect(Number.isNaN(compileColumn("r.nope.deeper")({}))).toBe(true);
    expect(() => compileColumn("1 +")).toThrow();
  });
  it("keeps columns by table+name and replaces duplicates", () => {
    const json = JSON.stringify({
      columns: [
        { name: "gap", table: "cells", expr: "1" },
        { name: "gap", table: "frames", expr: "2" },
        { name: "gap", table: "frames", expr: "3" },
      ],
    });
    const defs = parseDefs(json);
    expect(defs.columns.map(c => c.id)).toEqual(["cells:gap", "frames:gap"]);
    const out = applyColumns(sess, defs.columns);
    expect(numCol(out.cells, "gap")).toEqual([1]);
    expect(numCol(out.frames, "gap")).toEqual(series(300, () => 3));
  });
  it("round-trips definitions through storage, dropping bad entries", () => {
    const store = new Map<string, string>();
    const defs = parseDefs(
      JSON.stringify({
        columns: [
          { name: "a", expr: "1", table: "frames" },
          { name: "", expr: "2" },
        ],
        detectors: [
          { id: "d", code: "return [];" },
          { id: "", code: "x" },
        ],
        plots: "nope",
      }),
    );
    expect(defs.columns).toHaveLength(1);
    expect(defs.detectors).toHaveLength(1);
    expect(defs.plots).toEqual([]);
    saveDefs(defs, { setItem: (k, v) => void store.set(k, v) });
    expect(loadDefs({ getItem: k => store.get(k) ?? null })).toEqual(defs);
    expect(loadDefs({ getItem: () => null })).toEqual(EMPTY_DEFS);
    expect(parseDefs("not json")).toEqual(EMPTY_DEFS);
  });
});

describe("custom detectors and plots", () => {
  it("runs the starter detector and validates what it returns", () => {
    const d = compileDetector({
      id: "mine",
      title: "mine",
      code: DETECTOR_TEMPLATE,
    });
    const wide = makeSession("w", {
      frames: [
        {
          name: "a/x",
          n: 1000,
          runs: [series(300, i => (i % 2 === 0 ? 5 : 20))],
        },
      ],
    });
    const out = d.run({ sessions: [wide] });
    expect(out[0]?.kind).toBe("wide-spread");
    expect(out[0]?.spec.mark).toBe("ridge");
    const junk = compileDetector({
      id: "j",
      title: "j",
      code: "return [1, { score: 'x' }];",
    });
    expect(junk.run({ sessions: [] })).toEqual([]);
  });
  it("reports a bad detector through discover without hiding the others", () => {
    const bad = compileDetector({ id: "bad", title: "bad", code: "return 5;" });
    const d = discover([sess], [...BUILTIN_DETECTORS, bad]);
    expect(d.errors[0]).toContain("bad:");
  });
  it("builds a plot from the starter code", () => {
    const plot = compilePlot({ id: "p", title: "p", code: PLOT_TEMPLATE });
    const spec = {
      ...DEFAULT_SPEC,
      table: "cells" as const,
      encode: { x: "n", y: "frame", shade: "", split: "" },
    };
    const plan = plot(sess.cells, rowsWhere(sess.cells, []), spec);
    expect(plan.series[0]?.marks[0]).toMatchObject({ x: 1000, y: 12 });
    expect(() =>
      compilePlot({ id: "q", title: "q", code: "return 1;" })(
        sess.cells,
        [],
        spec,
      ),
    ).toThrow();
  });
});
