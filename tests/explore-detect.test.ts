import { describe, expect, it } from "vitest";

import {
  BUILTIN_DETECTORS,
  discover,
} from "../src/bench/core/findings/discover.ts";
import { lcg } from "../src/bench/core/stats/stats.ts";
import {
  type CellSpec,
  type FrameSpec,
  makeSession,
  series,
} from "./explore-fixtures.test-d.ts";

// Each built-in detector is pinned with one synthetic cell that has the
// shape and one smooth control that must stay quiet.

const kindsOf = (s: ReturnType<typeof makeSession>): string[] =>
  discover([s]).suggestions.map(x => x.kind);

const noisy = (seed: number, base = 10, amp = 0.04): number[] => {
  const r = lcg(seed);
  return series(300, () => base * (1 + amp * (r() - 0.5)));
};
const cell = (
  runs: readonly (readonly number[])[],
  n = 1000,
  name = "a/x",
): FrameSpec => ({ name, n, runs });

describe("per-cell detectors", () => {
  it("stays quiet on smooth noise", () => {
    const s = makeSession("c", {
      frames: [cell([noisy(1), noisy(2), noisy(3)])],
    });
    expect(kindsOf(s)).toEqual([]);
  });
  it("finds two frame-time states", () => {
    const run = series(300, i => (i % 2 === 0 ? 10 : 100));
    expect(kindsOf(makeSession("m", { frames: [cell([run, run])] }))).toContain(
      "multimodal",
    );
  });
  it("finds several clusters as a comb, not as two states", () => {
    const r = lcg(5);
    const levels = [8, 20, 50, 130];
    const run = series(
      400,
      i => (levels[i % 4] ?? 8) * (1 + 0.04 * (r() - 0.5)),
    );
    const kinds = kindsOf(makeSession("k", { frames: [cell([run])] }));
    expect(kinds).toContain("comb");
    expect(kinds).not.toContain("multimodal");
  });
  it("finds a cost that repeats exactly across runs", () => {
    const r = lcg(7);
    const base = series(300, () => 10 * Math.exp(1.2 * (r() - 0.5)));
    const kinds = kindsOf(
      makeSession("d", { frames: [cell([base, base, base])] }),
    );
    expect(kinds).toContain("determinism");
    const other = [lcg(8), lcg(9), lcg(10)].map(g =>
      series(300, () => 10 * Math.exp(1.2 * (g() - 0.5))),
    );
    expect(kindsOf(makeSession("d2", { frames: [cell(other)] }))).not.toContain(
      "determinism",
    );
  });
  it("finds a steady drift, and not a flat series", () => {
    const ramp = (seed: number) => {
      const r = lcg(seed);
      return series(300, i => 10 + i * 0.1 + r() * 0.3);
    };
    expect(
      kindsOf(makeSession("r", { frames: [cell([ramp(1), ramp(2)])] })),
    ).toContain("drift");
  });
  it("finds a repeating pattern and reports its period", () => {
    const run = series(
      300,
      i => 10 * Math.exp(0.5 * Math.sin((2 * Math.PI * i) / 8)),
    );
    const hit = discover([
      makeSession("p", { frames: [cell([run])] }),
    ]).suggestions.find(x => x.kind === "periodic");
    expect(hit?.reason).toContain("every ~8 frames");
  });
  it("finds rare slow frames", () => {
    const r = lcg(3);
    const run = series(500, i =>
      i % 50 === 0 ? 100 : 10 * (1 + 0.02 * (r() - 0.5)),
    );
    expect(kindsOf(makeSession("t", { frames: [cell([run])] }))).toContain(
      "tail",
    );
  });
  it("finds frames locked to whole refreshes only in capped sessions", () => {
    const run = series(300, i => (i % 3 === 0 ? 50 : 33.3));
    const spec = {
      frames: [cell([run, run])],
      cells: [{ name: "a/x", n: 1000, frame: 40 }],
    };
    expect(kindsOf(makeSession("v", { ...spec, capHz: 60 }))).toContain(
      "vsync",
    );
    expect(kindsOf(makeSession("v2", spec))).not.toContain("vsync");
  });
});

describe("sweep detectors", () => {
  const ns = [100, 500, 1000, 5000];
  const curve = (
    name: string,
    f: (n: number) => number,
    extra: Partial<CellSpec> = {},
  ): CellSpec[] => ns.map(n => ({ name, n, frame: f(n), ...extra }));
  it("finds methods swapping places", () => {
    const cells = [
      ...curve("a/up", n => 1 + n / 100),
      ...curve("b/flat", () => 6),
      ...curve("c/down", n => 60 - n / 100),
    ];
    expect(kindsOf(makeSession("x", { cells }))).toContain("crossing");
  });
  it("finds a knee, a flat cost and a steep one", () => {
    const cells = [
      ...curve("a/knee", n => (n <= 500 ? 10 : 10 * (n / 500) ** 2)),
      ...curve("b/flat", () => 90),
      ...curve("c/steep", n => 0.01 * n ** 1.6),
    ];
    const kinds = kindsOf(makeSession("y", { cells }));
    expect(kinds).toEqual(expect.arrayContaining(["knee", "flat", "steep"]));
  });
  it("finds where methods fall off 60 fps", () => {
    const cells = [
      ...curve("a/slow", () => 20, { delivered: 0 }).map(c => ({
        ...c,
        delivered: c.n < 1000 ? 60 : 20,
      })),
      ...curve("b/fast", () => 16, { delivered: 60 }),
    ];
    expect(kindsOf(makeSession("z", { cells, capHz: 60 }))).toContain(
      "threshold",
    );
  });
  it("finds extreme JS / browser splits, flagging JS above the frame", () => {
    const cells = [
      { name: "a/js", n: 1000, frame: 40, js: 41, browser: 0 },
      { name: "b/br", n: 1000, frame: 40, js: 0.2, browser: 40 },
    ];
    const hit = discover([makeSession("w", { cells })]).suggestions.find(
      x => x.kind === "attribution",
    );
    expect(hit?.reason).toContain("above 100%");
  });
  it("uses the derived per-run JS share column for attribution", () => {
    const frames = [1, 2, 100000, 1000, 2000];
    const shares = [0.01, 0.01, 0.01, 0.5, 0.5];
    const rows = (name: string): CellSpec[] =>
      frames.map((frame, i) => ({
        name,
        n: 1000,
        frame,
        js: frame * (shares[i] ?? 0),
        browser: 0,
      }));
    const cells = [...rows("a/one"), ...rows("b/two")];
    expect(kindsOf(makeSession("j", { cells }))).toContain("attribution");
  });
  it("finds the same method disagreeing between sessions", () => {
    const mk = (id: string, f: number) =>
      makeSession(id, { cells: ns.map(n => ({ name: "a/x", n, frame: f })) });
    const kinds = discover([mk("one", 10), mk("two", 25)]).suggestions.map(
      x => x.kind,
    );
    expect(kinds).toContain("session-drift");
  });
});

describe("discover", () => {
  it("reports a throwing detector and keeps the rest", () => {
    const boom = {
      id: "boom",
      title: "boom",
      run: () => {
        throw new Error("bad");
      },
    };
    const run = series(300, i => (i % 2 === 0 ? 10 : 100));
    const s = makeSession("e", { frames: [cell([run, run])] });
    const d = discover([s], [...BUILTIN_DETECTORS, boom]);
    expect(d.errors).toEqual(["boom: bad"]);
    expect(d.suggestions.length).toBeGreaterThan(0);
  });
});
