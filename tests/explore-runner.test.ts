import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import {
  listSessions,
  parseFileUrl,
  rootsFrom,
} from "../scripts/bench-sessions.ts";
import { benchOptionsOf } from "../src/bench/core/methods/protocol.ts";
import type {
  BenchRun,
  BenchSession,
} from "../src/bench/core/results/bench.ts";
import {
  browserLabel,
  browserSession,
} from "../src/bench/core/results/browser-session.ts";
import { toStored } from "../src/bench/core/results/frames.ts";
import { numCol, textCol } from "../src/bench/core/results/table.ts";
import {
  DEFAULT_CONDITIONS,
  conditionsQuery,
} from "../src/bench/site/lab/conditions.ts";

// The runner's condition controls, the frames mode it must accept, the bridge
// from a browser-measured session to the explorer, and the dev-server session
// listing.

describe("conditions", () => {
  it("writes only what differs from the defaults, and lets extra win", () => {
    expect(conditionsQuery(DEFAULT_CONDITIONS, "")).toBe("");
    const c = { ...DEFAULT_CONDITIONS, glyph: "roll", pool: "4096" };
    expect(conditionsQuery(c, "")).toBe("glyph=roll&pool=4096");
    expect(conditionsQuery(c, "pool=21000&seed=2")).toBe(
      "glyph=roll&pool=21000&seed=2",
    );
  });
});

describe("stage protocol", () => {
  const base = "?bench=1&bsession=s&bmode=frames&bseconds=5&bframes=60&brun=1";
  it("accepts the zeros the runner sends in frames mode", () => {
    const o = benchOptionsOf(`${base}&bhz=0&bwarmup=0&bwarmupframes=0`);
    expect(o?.hz).toBe(0);
    expect(o?.warmupSeconds).toBe(0);
    expect(o?.warmupFrames).toBe(0);
  });
  it("keeps Hz positive in time mode, where it is the refresh cap", () => {
    expect(() => benchOptionsOf("?bench=1&bsession=s&bhz=0")).toThrow(
      /bad bhz/,
    );
    expect(benchOptionsOf("?bench=1&bsession=s&bhz=30")?.hz).toBe(30);
  });
  it("still rejects negatives, fractions and a zero-length window", () => {
    expect(() => benchOptionsOf(`${base}&bhz=-1`)).toThrow();
    expect(() => benchOptionsOf(`${base}&bwarmup=1.5`)).toThrow();
    expect(() =>
      benchOptionsOf(`${base.replace("bframes=60", "bframes=0")}`),
    ).toThrow();
  });
});

const run = (frame: number): BenchRun => ({
  variant: "2d",
  method: "sprite",
  name: "2d/sprite",
  n: 100,
  run: 1,
  frame,
  frameMean: frame,
  frameP95: frame,
  frameP99: frame,
  delivered: 0,
  dropped: 0,
  frameMax: frame,
  low1: 0,
  js: 1,
  browser: frame - 1,
  count: 3,
});

const session: BenchSession = {
  id: "abc",
  createdAt: "2026-12-17T10:34:00.000Z",
  mode: "frames",
  motion: "line",
  query: "glyph=roll",
  order: "forward",
  runs: 1,
  hz: 0,
  seconds: 5,
  warmupSeconds: 2,
  frames: 3,
  warmupFrames: 0,
  charts: [],
  done: true,
  results: [run(5)],
  errors: [],
};

describe("a session measured in this browser", () => {
  const frames = toStored("abc", "2d/sprite", 100, 1, [
    { t: 0, interval: 5, js: 1 },
    { t: 5, interval: 6, js: 1 },
    { t: 11, interval: 5, js: 2 },
  ]);
  it("becomes an explorer session with its frames", () => {
    const s = browserSession(session, [frames]);
    expect(s.id).toBe("browser:abc");
    expect(s.cells.n).toBe(1);
    expect(numCol(s.frames, "interval")).toEqual([5, 6, 5]);
    expect(textCol(s.frames, "name")).toEqual(Array(3).fill("2d/sprite"));
    expect(numCol(s.frames, "browser")).toEqual([4, 5, 3]);
  });
  it("is labelled with its motion, mode and conditions", () => {
    expect(browserLabel(session)).toMatch(
      /^line frames · \d+ \w{3} \d\d:\d\d · glyph=roll$/,
    );
  });
});

describe("dev-server sessions", () => {
  const dirs: string[] = [];
  afterAll(async () => {
    for (const d of dirs) await rm(d, { recursive: true, force: true });
  });
  it("lists folders holding both logs, newest first, and nothing else", async () => {
    const root = await mkdtemp(join(tmpdir(), "bench-"));
    dirs.push(root);
    for (const d of ["a/s1", "a/s2", "b/half"])
      await mkdir(join(root, d), { recursive: true });
    await writeFile(join(root, "a/s1/runs.csv"), "x");
    await writeFile(join(root, "a/s1/frames.csv"), "x");
    await new Promise(r => setTimeout(r, 20));
    await writeFile(join(root, "a/s2/runs.csv"), "x");
    await writeFile(join(root, "a/s2/frames.csv"), "x");
    await writeFile(join(root, "b/half/runs.csv"), "x");
    const list = await listSessions([root]);
    expect(list.map(s => s.name)).toEqual(["a/s2", "a/s1"]);
    expect(list.map(s => s.id)).toEqual(["0", "1"]);
  });
  it("serves only the two logs, by id", () => {
    expect(parseFileUrl("/__bench/sessions/3/runs.csv")).toEqual({
      id: "3",
      file: "runs.csv",
    });
    expect(parseFileUrl("/__bench/sessions/3/frames.csv")?.file).toBe(
      "frames.csv",
    );
    expect(parseFileUrl("/__bench/sessions/3/meta.json")).toBeNull();
    expect(parseFileUrl("/__bench/sessions/../../etc/passwd")).toBeNull();
    expect(parseFileUrl("/__bench/sessions/x/runs.csv")).toBeNull();
  });
  it("reads extra roots from the environment", () => {
    const r = rootsFrom("/data/a:/data/b", "/repo");
    expect(r[0]).toBe("/repo/out/logs");
    expect(r.slice(1)).toEqual(["/data/a", "/data/b"]);
    expect(rootsFrom(undefined, "/repo")).toEqual(["/repo/out/logs"]);
  });
  it("names sessions below the root and skips node_modules", async () => {
    const root = await mkdtemp(join(tmpdir(), "bench-"));
    dirs.push(root);
    await mkdir(join(root, "s1"), { recursive: true });
    await writeFile(join(root, "s1/runs.csv"), "x");
    await writeFile(join(root, "s1/frames.csv"), "x");
    await mkdir(join(root, "node_modules/pkg"), { recursive: true });
    await writeFile(join(root, "node_modules/pkg/runs.csv"), "x");
    await writeFile(join(root, "node_modules/pkg/frames.csv"), "x");
    const list = await listSessions([root]);
    expect(list).toHaveLength(1);
    expect(list[0]?.name).toBe("s1");
  });
});
