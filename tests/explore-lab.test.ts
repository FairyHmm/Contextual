import { describe, expect, it } from "vitest";

import type { Entry } from "../src/bench/core/methods/entries.ts";
import type { BenchRun } from "../src/bench/core/results/bench.ts";
import {
  chosenEntries,
  familyPicks,
  resultRows,
  startPicks,
} from "../src/bench/site/lab/model.ts";

// The lab screen's choices: which methods stand for a family, what a run
// measures as conditions change, and the results table.

const entry = (
  name: string,
  def: boolean,
  requires: Entry["requires"] = {},
): Entry => {
  const [variant = "", method = ""] = name.split("/");
  return { name, variant, method, def, requires };
};
const ALL = [
  entry("2d/sprite", true),
  entry("2d/path2d", false),
  entry("2d/textpath", false, { motion: ["textpath"] }),
  entry("2d/glyphs", false, { glyph: ["roll"] }),
  entry("html/translate", true),
  entry("html/waapi", false, { motion: ["orbit"] }),
];
const names = (l: readonly Entry[]): string[] => l.map(e => e.name);

describe("lab method choices", () => {
  it("stands a family for the method that draws the condition", () => {
    const at = (motion: string, q = ""): string | undefined =>
      familyPicks(ALL, motion, q).get("2d")?.name;
    expect(at("line")).toBe("2d/sprite");
    expect(at("textpath")).toBe("2d/textpath");
    expect(at("line", "glyph=roll")).toBe("2d/glyphs");
  });
  it("starts with each stand-in, plus techniques only this motion offers", () => {
    expect(startPicks(ALL, "line", "")).toEqual([
      "2d/sprite",
      "html/translate",
    ]);
    expect(startPicks(ALL, "orbit", "")).toEqual([
      "2d/sprite",
      "html/translate",
      "html/waapi",
    ]);
  });
  it("measures exactly the ticked methods, and keeps a family whose ticks cannot run", () => {
    const picked = ["2d/path2d", "2d/sprite"];
    expect(names(chosenEntries(ALL, "line", "", picked))).toEqual([
      "2d/sprite",
      "2d/path2d",
    ]);
    expect(names(chosenEntries(ALL, "line", "", []))).toEqual([]);
    expect(
      names(chosenEntries(ALL, "textpath", "", ["2d/waapi", "2d/glyphs"])),
    ).toEqual(["2d/textpath"]);
  });
  it("tables the median of each method's repeats, fastest first", () => {
    const run = (name: string, frame: number, js: number): BenchRun => ({
      variant: "a",
      method: "b",
      name,
      n: 1,
      run: 1,
      frame,
      frameMean: frame,
      frameP95: frame,
      frameP99: frame,
      delivered: 0,
      dropped: 0,
      frameMax: frame,
      low1: 0,
      js,
      browser: 0,
      count: 1,
    });
    const rows = resultRows([
      run("slow", 30, 1),
      run("fast", 10, 5),
      run("fast", 20, 7),
    ]);
    expect(rows.map(r => [r.name, r.frame, r.runs])).toEqual([
      ["fast", 15, 2],
      ["slow", 30, 1],
    ]);
  });
});
