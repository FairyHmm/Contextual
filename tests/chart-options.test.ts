import type { EChartsOption } from "echarts";
import { describe, expect, it } from "vitest";

import { isRecord } from "../src/bench/core/results/guard.ts";
import { barsOption, linesOption } from "../src/bench/site/drawing/legacy.ts";

// The graphs page's chart builders: pure option objects, so they test in Node.

const series = (o: EChartsOption): Record<string, unknown>[] => {
  const list = isRecord(o) ? o.series : null;
  return Array.isArray(list) ? list.filter(isRecord) : [];
};

const field = (o: EChartsOption, key: string): unknown =>
  isRecord(o) ? o[key] : null;

describe("chart options", () => {
  it("line option keeps series names, a threshold line and log x", () => {
    const o = linesOption(
      [
        {
          name: "2d/sprite",
          points: [
            { x: 100, y: 60 },
            { x: 1000, y: 40 },
          ],
        },
      ],
      {
        xLabel: "objects (N)",
        yLabel: "FPS",
        hlines: [{ y: 60, label: "60 fps" }],
      },
    );
    expect(field(o, "xAxis")).toMatchObject({ type: "log" });
    expect(series(o)).toHaveLength(2);
    expect(series(o)[0]).toMatchObject({ name: "2d/sprite" });
    expect(series(o)[1]).toMatchObject({
      name: "60 fps",
      lineStyle: { type: "dashed" },
    });
  });
  it("bar option stacks JS and Browser on a horizontal axis", () => {
    const o = barsOption([{ name: "2d/sprite", a: 3, b: 1 }], {
      aLabel: "JS (step + render)",
      bLabel: "Browser",
    });
    expect(field(o, "yAxis")).toMatchObject({
      type: "category",
      data: ["2d/sprite"],
    });
    expect(series(o).map(s => s["name"])).toEqual([
      "JS (step + render)",
      "Browser",
    ]);
    expect(series(o)[0]?.["stack"]).toBe("ms");
  });
});
