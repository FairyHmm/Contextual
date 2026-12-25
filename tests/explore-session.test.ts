import { describe, expect, it } from "vitest";

import {
  labelOf,
  loadSessionDir,
  sessionDirs,
} from "../src/bench/core/results/files.ts";
import { sessionName } from "../src/bench/core/results/labels.ts";
import { sessionFromCsv } from "../src/bench/core/results/session.ts";
import { numCol } from "../src/bench/core/results/table.ts";

// Loading bench logs from picked folders and building explorer sessions.

const file = (path: string, text = "") => ({
  path,
  text: () => Promise.resolve(text),
});

describe("session folders", () => {
  it("finds folders holding both logs, in path order", () => {
    const dirs = sessionDirs([
      file("W4/b/frames.csv"),
      file("W4/b/runs.csv"),
      file("W3/a/runs.csv"),
      file("W3/a/frames.csv"),
      file("W3/c/runs.csv"),
      file("W3/readme.md"),
    ]);
    expect(dirs.map(d => d.dir)).toEqual(["W3/a", "W4/b"]);
  });
  it("labels a session from its first row and loads it", async () => {
    const head = "variant,method,motion,n,run,mode,frame";
    const runs = `${head}\na,x,clusters,100,1,time,5\n`;
    const frames =
      "variant,method,motion,n,run,index,t,interval,js\na,x,clusters,100,1,0,0,5,1\n";
    expect(labelOf(runs, "logs/bench-1")).toBe("clusters time · bench-1");
    const s = await loadSessionDir({
      dir: "logs/bench-1",
      runs: file("logs/bench-1/runs.csv", runs),
      frames: file("logs/bench-1/frames.csv", frames),
    });
    expect(s.frames.n).toBe(1);
  });
});

const runsHead = "variant,method,n,frame\n2d,webgl,100,5";
describe("session building", () => {
  it("clamps browser time and aligns derived columns with missing sources", () => {
    const s = sessionFromCsv(
      "s",
      "line frames · bench-20261119-063402",
      runsHead,
      "variant,method,n,run,index,interval,js\n2d,webgl,100,1,0,5,10",
    );
    expect(numCol(s.frames, "browser")).toEqual([0]);
    expect(numCol(s.frames, "jsShare")).toEqual([2]);
    const miss = sessionFromCsv(
      "m",
      "m",
      runsHead,
      "variant,method,n,run,index\n2d,webgl,100,1,0",
    );
    const cols = [
      ...Object.values(miss.cells.cols),
      ...Object.values(miss.frames.cols),
    ];
    expect(cols.every(c => c.length === 1)).toBe(true);
    expect(Number.isNaN(numCol(miss.frames, "browser")[0])).toBe(true);
    expect(sessionName(s.label)).toEqual({
      title: "line · frames",
      when: "19 Nov 06:34",
      note: "",
    });
    expect(sessionName("line frames · 17 Dec 17:34 · glyph=roll")).toEqual({
      title: "line · frames",
      when: "17 Dec 17:34",
      note: "glyph=roll",
    });
  });
});
