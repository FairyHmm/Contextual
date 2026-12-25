import type { ChartPlan, ChartSpec } from "../../core/findings/spec.ts";
import { cv } from "./marks.ts";

// Converts the simple { series: [{ name, points, line }] } shape that user
// custom plots return into the shared keyed ChartPlan.

export interface LineSeriesInput {
  readonly name: string;
  readonly points: readonly { x: number; y: number }[];
  readonly line: boolean;
  readonly step?: boolean;
  readonly fill?: boolean;
}

export function planFromLines(
  spec: ChartSpec,
  total: number,
  lines: readonly LineSeriesInput[],
  labels: { xLabel: string; yLabel: string; logX: boolean; logY: boolean },
  rows: number,
): ChartPlan {
  return {
    spec,
    series: lines.map(s => ({
      key: s.name,
      name: s.name,
      mark: s.line ? "line" : "point",
      ...(s.step === undefined ? {} : { step: s.step }),
      ...(s.fill === undefined ? {} : { fill: s.fill }),
      marks: s.points.map((p, j) => ({
        key: `${s.name}|${j}`,
        seriesKey: s.name,
        focus: false,
        x: p.x,
        y: p.y,
        channels: {
          x: cv(labels.xLabel, p.x),
          y: cv(labels.yLabel, p.y),
        },
      })),
    })),
    xLabel: labels.xLabel,
    yLabel: labels.yLabel,
    logX: labels.logX,
    logY: labels.logY,
    xTicks: null,
    yTicks: null,
    indicators: null,
    rows,
    total,
    notes: [],
  };
}
