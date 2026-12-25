import type { BarSeriesOption, EChartsOption, LineSeriesOption } from "echarts";

import {
  AXIS_TEXT,
  GRID_LINE,
  LEGEND_TEXT,
  PALETTE,
  colorFor,
} from "./theme.ts";

// A multi-series line chart: logarithmic x (the N levels are log-spaced),
// linear y. Threshold lines are extra dashed series spanning the x range, so
// they ride the legend and tooltips.

export interface LineSeries {
  name: string;
  points: readonly { x: number; y: number }[];
}

export interface HLine {
  y: number;
  label: string;
}

export function linesOption(
  series: readonly LineSeries[],
  opts: { xLabel: string; yLabel: string; hlines?: readonly HLine[] },
): EChartsOption {
  const xs = series.flatMap(s => s.points.map(p => p.x));
  const xMin = Math.min(...xs, 1);
  const xMax = Math.max(...xs, xMin * 10);
  const lines: LineSeriesOption[] = series.map((s, i) => ({
    id: s.name,
    name: s.name,
    type: "line",
    symbolSize: 6,
    lineStyle: { width: 2.5, color: colorFor(i) },
    itemStyle: { color: colorFor(i) },
    data: s.points.map(p => [p.x, p.y]),
  }));
  const marks: LineSeriesOption[] = (opts.hlines ?? []).map(h => ({
    id: h.label,
    name: h.label,
    type: "line",
    showSymbol: false,
    lineStyle: { type: "dashed", width: 1.5, color: PALETTE.threshold },
    itemStyle: { color: PALETTE.threshold },
    data: [
      [xMin, h.y],
      [xMax, h.y],
    ],
  }));
  return {
    animation: false,
    grid: { left: 64, right: 24, top: 16, bottom: 76 },
    legend: { bottom: 0, type: "scroll", textStyle: LEGEND_TEXT },
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "log",
      name: opts.xLabel,
      nameLocation: "middle",
      nameGap: 30,
      axisLabel: AXIS_TEXT,
      splitLine: GRID_LINE,
    },
    yAxis: {
      type: "value",
      name: opts.yLabel,
      nameLocation: "middle",
      nameGap: 44,
      axisLabel: AXIS_TEXT,
      splitLine: GRID_LINE,
    },
    series: [...lines, ...marks],
  };
}

export interface StackRow {
  name: string;
  a: number;
  b: number;
}

/** Horizontal stacked bars (JS in front, Browser behind), one row per entry. */
export function barsOption(
  rows: readonly StackRow[],
  opts: { aLabel: string; bLabel: string },
): EChartsOption {
  const stacked: BarSeriesOption[] = [
    {
      name: opts.aLabel,
      type: "bar",
      stack: "ms",
      itemStyle: { color: PALETTE.series[1] },
      data: rows.map(r => r.a),
    },
    {
      name: opts.bLabel,
      type: "bar",
      stack: "ms",
      itemStyle: { color: PALETTE.series[3] },
      data: rows.map(r => r.b),
    },
  ];
  return {
    animation: false,
    grid: { left: 150, right: 24, top: 16, bottom: 64 },
    legend: { bottom: 0, textStyle: LEGEND_TEXT },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "value",
      name: "ms",
      nameLocation: "middle",
      nameGap: 30,
      axisLabel: AXIS_TEXT,
      splitLine: GRID_LINE,
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: rows.map(r => r.name),
      axisLabel: { ...AXIS_TEXT, fontSize: 11 },
    },
    series: stacked,
  };
}
