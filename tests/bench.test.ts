import { describe, expect, it } from "vitest";

import type { Entry } from "../src/bench/core/methods/entries.ts";
import { gateEntries, stageUrl } from "../src/bench/core/methods/gating";
import { benchOptionsOf } from "../src/bench/core/methods/protocol";
import {
  type AggRow,
  summarizeFrames,
  thresholds,
} from "../src/bench/core/results/bench.ts";
import { median } from "../src/bench/core/stats/math.ts";

// The runner protocol mirrors the harness numbers, so these pin the shared
// formulas (even-count median, dropped vsyncs, 1% low), the bench URL
// parsing, the supports gating and the threshold definitions.

describe("summarizeFrames", () => {
  it("derives frame, js, browser, delivered, dropped and 1% low", () => {
    const frames = Array.from({ length: 61 }, (_, i) => ({
      t: i * 40,
      interval: i === 0 ? 0 : 40,
      js: 5,
    }));
    const s = summarizeFrames(frames, 60);
    expect(s.count).toBe(61);
    expect(s.frame).toBe(40);
    expect(s.js).toBe(5);
    expect(s.browser).toBe(35);
    expect(s.delivered).toBeCloseTo(25);
    // 60 intervals of 40 ms at a 60 Hz budget each miss one vsync, over 2.4 s.
    expect(s.dropped).toBeCloseTo(25);
    expect(s.low1).toBeCloseTo(25);
    expect(s.frameMax).toBe(40);
    expect(s.frameP95).toBe(40);
  });
  it("drops nothing in frames mode (hz 0)", () => {
    const s = summarizeFrames([{ t: 0, interval: 0, js: 1 }], 0);
    expect(s.dropped).toBe(0);
    expect(s.delivered).toBe(0);
  });
  it("median averages the two middle samples for even counts", () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});
describe("thresholds", () => {
  const row = (partial: Partial<AggRow>): AggRow => ({
    name: "2d/sprite",
    variant: "2d",
    method: "sprite",
    n: 100,
    frame: 2,
    frameP95: 3,
    delivered: 60,
    dropped: 0,
    js: 1,
    browser: 1,
    ...partial,
  });
  it("finds the first N below 60 and 30 fps, and over the ms budgets", () => {
    const rows = [
      row({ n: 100, delivered: 60, frame: 10 }),
      row({ n: 500, delivered: 59, frame: 20 }),
      row({ n: 5000, delivered: 25, frame: 40 }),
    ];
    expect(thresholds(rows)).toEqual([
      { name: "2d/sprite", fps60: 500, fps30: 5000, ms60: 500, ms30: 5000 },
    ]);
  });
});
describe("benchOptionsOf", () => {
  it("is null without bench=1", () => {
    expect(benchOptionsOf("")).toBeNull();
    expect(benchOptionsOf("?variant=2d&bench=0")).toBeNull();
  });
  it("reads the protocol params with harness-matching defaults", () => {
    expect(
      benchOptionsOf("?bench=1&bmode=frames&bframes=120&brun=2&bsession=s1"),
    ).toEqual({
      mode: "frames",
      hz: 0,
      seconds: 5,
      warmupSeconds: 2,
      frames: 120,
      warmupFrames: 60,
      session: "s1",
      run: 2,
    });
  });
  it("throws on a bad mode or number", () => {
    expect(() => benchOptionsOf("?bench=1&bmode=nope")).toThrow(/bad bmode/);
    expect(() => benchOptionsOf("?bench=1&bhz=0")).toThrow(/bad bhz/);
    expect(() => benchOptionsOf("?bench=1&bseconds=x")).toThrow(/bad bseconds/);
  });
});
const entry = (partial: Partial<Entry>): Entry => ({
  variant: "2d",
  method: "sprite",
  name: "2d/sprite",
  def: true,
  requires: {},
  ...partial,
});
describe("gateEntries", () => {
  it("drops methods whose supports reject the query, per param", () => {
    const entries = [
      entry({}),
      entry({
        variant: "svg-path",
        method: "d-rel",
        name: "svg-path/d-rel",
        def: true,
        requires: { color: ["none"] },
      }),
    ];
    const { kept, dropped } = gateEntries(entries, "line", "color=speed");
    expect(kept.map(e => e.name)).toEqual(["2d/sprite"]);
    expect(dropped).toEqual([
      { param: "color", value: "speed", names: ["svg-path/d-rel"] },
    ]);
  });
  it("gates on the motion axis too", () => {
    const entries = [
      entry({
        variant: "html",
        method: "waapi",
        name: "html/waapi",
        def: false,
        requires: { motion: ["orbit"] },
      }),
    ];
    expect(gateEntries(entries, "line", "").kept).toEqual([]);
    expect(gateEntries(entries, "orbit", "").kept).toHaveLength(1);
  });
});
describe("stageUrl", () => {
  it("carries the config and bench protocol, overriding the query", () => {
    const url = stageUrl(entry({}), {
      n: 500,
      motion: "clusters",
      query: "color=speed&bench=0&bmode=frames",
      bench:
        benchOptionsOf("?bench=1&bsession=s1&brun=2") ??
        (() => {
          throw new Error("no bench");
        })(),
    });
    const q = new URLSearchParams(url.split("?")[1] ?? "");
    expect(q.get("variant")).toBe("2d");
    expect(q.get("method")).toBe("sprite");
    expect(q.get("n")).toBe("500");
    expect(q.get("color")).toBe("speed");
    expect(q.get("bench")).toBe("1");
    expect(q.get("bmode")).toBe("time");
    expect(q.get("brun")).toBe("2");
  });
});
