import { describe, expect, it } from "vitest";

import { FORMS } from "../src/bench/core/findings/forms.ts";
import { normalizeSpec } from "../src/bench/core/findings/normalize.ts";
import { specForPreset } from "../src/bench/core/findings/preset.ts";
import { DEFAULT_SPEC } from "../src/bench/core/findings/spec.ts";
import {
  concatTables,
  numCol,
  parseCsv,
} from "../src/bench/core/results/table.ts";
import { quantile } from "../src/bench/core/stats/math.ts";
import { groupRows, rowsWhere } from "../src/bench/core/stats/query.ts";
import {
  ecdf,
  histogram,
  lcg,
  sampleRows,
} from "../src/bench/core/stats/stats.ts";
import { makeSession } from "./explore-fixtures.test-d.ts";

// The explorer's pure data layer: tables, focus, statistics, spec defaults.

describe("table", () => {
  it("detects numeric columns and tolerates CRLF", () => {
    const t = parseCsv("a,b\r\n1,x\r\n2,y\r\n");
    expect(t.n).toBe(2);
    expect(t.cols["a"]).toEqual([1, 2]);
    expect(t.cols["b"]).toEqual(["x", "y"]);
  });
  it("stacks tables and fills missing columns", () => {
    const t = concatTables([parseCsv("a,b\n1,x"), parseCsv("a\n2")]);
    expect(t.n).toBe(2);
    expect(t.cols["b"]).toEqual(["", "y"]);
    expect(numCol(t, "a")).toEqual([1, 2]);
  });
  it("parses quoted cells, doubled quotes and embedded newlines", () => {
    const t = parseCsv('a,b\n1,"x,y"\n2,"say ""hi"""\n3,"l1\nl2"\n');
    expect(t.n).toBe(3);
    expect(t.cols["b"]).toEqual(["x,y", 'say "hi"', "l1\nl2"]);
  });
  it("maps empty text cells to NaN and aligns mixed columns", () => {
    expect(numCol(parseCsv("n,v\n10,1\n20,\n30,3"), "v")).toEqual([1, NaN, 3]);
    const mixed = concatTables([parseCsv("a\n1"), parseCsv("a,b\n2,y")]);
    expect([mixed.cols["a"], mixed.cols["b"]]).toEqual([
      [1, 2],
      ["", "y"],
    ]);
    expect(
      concatTables([parseCsv("v\n1"), parseCsv("v\nx")]).cols["v"],
    ).toEqual(["1", "x"]);
  });
});

describe("query", () => {
  const t = parseCsv("name,n,v\na/x,100,1\na/y,500,2\nb/x,500,3");
  it("filters with every operator and ignores unusable filters", () => {
    const f = (col: string, op: "=" | ">" | "matches" | "in", value: string) =>
      rowsWhere(t, [{ col, op, value }]);
    expect(f("n", "=", "500")).toEqual([1, 2]);
    expect(f("v", ">", "1")).toEqual([1, 2]);
    expect(f("name", "matches", "^a/")).toEqual([0, 1]);
    expect(f("name", "in", "a/x, b/x")).toEqual([0, 2]);
    expect(f("nope", "=", "1")).toEqual([0, 1, 2]);
    expect(f("n", "=", "")).toEqual([0, 1, 2]);
    expect(f("name", "matches", "(")).toEqual([]);
  });
  it("groups numeric keys numerically", () => {
    const g = groupRows(t, [0, 1, 2], "n");
    expect(g.map(e => e[0])).toEqual(["100", "500"]);
    expect(groupRows(t, [0, 1], "")[0]?.[0]).toBe("all");
  });
});

describe("stats", () => {
  it("interpolates quantiles", () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBeCloseTo(2.5);
  });
  it("makes histograms that sum to one and CDFs that end at one", () => {
    const v = [1, 2, 2, 3, 10, 40];
    const h = histogram(v, 5, true);
    expect(h.reduce((s, p) => s + p.y, 0)).toBeCloseTo(1);
    const c = ecdf(v);
    expect(c[c.length - 1]?.y).toBe(1);
    expect(c.every((p, i) => i === 0 || p.y >= (c[i - 1]?.y ?? 0))).toBe(true);
  });
  it("samples at most the cap, repeatably", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => i);
    const a = sampleRows(rows, 50, lcg(1));
    expect(a).toHaveLength(50);
    expect(sampleRows(rows, 50, lcg(1))).toEqual(a);
  });
});

describe("session and spec normalisation", () => {
  it("derives the browser and refresh columns", () => {
    const s = makeSession("s", {
      frames: [{ name: "a/x", n: 1, runs: [[34, 17]] }],
    });
    expect(numCol(s.frames, "browser")).toEqual([33, 16]);
    expect(numCol(s.frames, "refreshes")).toEqual([2, 1]);
  });
  it("builds complete form specs from the defaults", () => {
    for (const form of FORMS) {
      const v = specForPreset(form, []);
      for (const key of Object.keys(DEFAULT_SPEC)) expect(key in v).toBe(true);
      expect([v.agg, v.bins, v.cap]).toEqual([
        DEFAULT_SPEC.agg,
        DEFAULT_SPEC.bins,
        DEFAULT_SPEC.cap,
      ]);
    }
  });
  it("defaults invalid fields", () => {
    const v = normalizeSpec({
      mark: "nope",
      logX: "yes",
      bins: -1,
      cap: 0,
      focus: [{ col: "n", op: "?" }, 3],
      encode: { x: "js" },
    });
    expect(v.mark).toBe(DEFAULT_SPEC.mark);
    expect(v.logX).toBe(DEFAULT_SPEC.logX);
    expect(v.bins).toBe(DEFAULT_SPEC.bins);
    expect(v.cap).toBe(DEFAULT_SPEC.cap);
    expect(v.encode.x).toBe("js");
    expect(v.focus).toEqual([{ col: "n", op: "=", value: "" }]);
  });
});
