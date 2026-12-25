import type { EChartsOption } from "echarts";

import { markDef } from "../../core/findings/marks.ts";
import type {
  ChartMark,
  ChartPlan,
  MarkKind,
} from "../../core/findings/spec.ts";
import { axes } from "./axes.ts";
import { cartesianSeries } from "./cartesian.ts";
import { flowSeries } from "./flow.ts";
import { radarOption } from "./radar.ts";
import { LEGEND_TEXT } from "./theme.ts";
import { tooltip } from "./tooltip.ts";

// The single ChartPlan -> ECharts adapter. Every series and mark carries an id
// from the plan, so ECharts can morph between views; tooltips are built from
// the plan's channel labels, not raw arrays.

export type ChartOption = EChartsOption;

const MORPH_LIMIT = 6000;
const NAMED = 24;

const isAxisTip = (plan: ChartPlan): boolean =>
  plan.series.length > 0 &&
  plan.series.every(s => s.mark === "line" || s.mark === "area");

function frameLine(plan: ChartPlan) {
  if (!/\b(frame|interval)\b/.test(plan.yLabel)) return undefined;
  return {
    silent: true,
    symbol: "none",
    lineStyle: { color: "#888", type: "dashed" },
    label: {
      formatter: "60 fps",
      position: "insideStartTop",
      color: "#aaa",
    },
    data: [{ yAxis: 1000 / 60 }],
  };
}

function diagonalLine(plan: ChartPlan, marks: readonly ChartMark[]) {
  if (
    markDef(plan.spec.mark).reference !== "diagonal" ||
    plan.xTicks !== null ||
    plan.yTicks !== null
  )
    return undefined;
  const xs = marks.flatMap(m => (m.x === undefined ? [] : [m.x]));
  const ys = marks.flatMap(m => (m.y === undefined ? [] : [m.y]));
  const lo = Math.max(1e-9, Math.min(...xs, ...ys));
  const hi = Math.max(...xs, ...ys, lo * 10);
  return {
    silent: true,
    symbol: "none",
    lineStyle: { color: "#888", type: "dashed" },
    label: {
      formatter: `${plan.xLabel} = ${plan.yLabel}`,
      position: "insideEndTop",
      color: "#aaa",
    },
    data: [[{ coord: [lo, lo] }, { coord: [hi, hi] }]],
  };
}

export function chartOption(plan: ChartPlan): EChartsOption {
  const marks = plan.series.flatMap(s => s.marks);
  const anyFocus = marks.some(m => m.focus);
  const kinds = new Set(plan.series.map(s => s.mark));
  const only = (kind: MarkKind): boolean => kinds.size === 1 && kinds.has(kind);
  const labelled = plan.series.length <= NAMED && only("line");
  const flow = kinds.has("link");
  const radar = kinds.has("radar");
  const heat = kinds.has("heat") || kinds.has("cells");
  const base: EChartsOption = {
    animation: marks.length <= MORPH_LIMIT,
    animationDurationUpdate: 900,
    backgroundColor: "transparent",
    tooltip: tooltip(isAxisTip(plan), plan.xLabel, plan.yLabel),
    legend: {
      show: !flow,
      bottom: 0,
      type: "scroll",
      textStyle: LEGEND_TEXT,
    },
    grid: { left: 70, right: labelled ? 190 : 24, top: 16, bottom: 90 },
  };
  if (radar) return { ...base, ...radarOption(plan, marks) };
  if (flow) return { ...base, series: plan.series.map(flowSeries) };
  const dim = (m: ChartMark): boolean => anyFocus && !m.focus;
  const series = plan.series.map(s => cartesianSeries(plan, s, dim, labelled));
  const first = series[0];
  if (first !== undefined) {
    first.markLine = diagonalLine(plan, marks) ?? frameLine(plan);
    if (first.markLine === undefined) delete first.markLine;
  }
  const { xAxis, yAxis } = axes(plan);
  const visualMap =
    heat && plan.xTicks !== null
      ? {
          show: false,
          min: 0,
          max: Math.max(1, ...marks.map(m => m.value ?? 0)),
        }
      : undefined;
  return {
    ...base,
    xAxis,
    yAxis,
    ...(visualMap === undefined ? {} : { visualMap }),
    series,
  };
}
