import type {
  BarSeriesOption,
  BoxplotSeriesOption,
  HeatmapSeriesOption,
  LineSeriesOption,
  ScatterSeriesOption,
  SeriesOption,
} from "echarts";

import type {
  ChartMark,
  ChartPlan,
  MarkKind,
  PlanSeries,
} from "../../core/findings/spec.ts";
import { markData } from "./datum.ts";
import { colorOfSeries, envelope } from "./series.ts";

// Cartesian ECharts series and data items built from keyed plan marks.

type Dim = (mark: ChartMark) => boolean;
type Builder = (
  plan: ChartPlan,
  series: PlanSeries,
  dim: Dim,
  labelled: boolean,
) => SeriesOption;

const xy = (m: ChartMark): number[] => [m.x ?? 0, m.y ?? 0];

const DASHES: readonly (number[] | "solid")[] = [
  "solid",
  [8, 4],
  [2, 3],
  [8, 3, 2, 3],
  [12, 3],
];

const sameLine = (a: PlanSeries, b: PlanSeries): boolean =>
  a.marks.length === b.marks.length &&
  a.marks.every((m, i) => m.x === b.marks[i]?.x && m.y === b.marks[i]?.y);

function dashFor(plan: ChartPlan, s: PlanSeries): number[] | "solid" {
  const index = plan.series.indexOf(s);
  const twins = plan.series
    .slice(0, index)
    .filter(other => other.mark === s.mark && sameLine(other, s)).length;
  return twins === 0 ? "solid" : (DASHES[twins % DASHES.length] ?? "solid");
}

const lineBuilder: Builder = (plan, s, dim, labelled) => {
  const color = colorOfSeries(s);
  const out: LineSeriesOption = {
    ...envelope(s),
    type: "line",
    symbol: "circle",
    symbolSize: 7,
    showSymbol: s.marks.length <= 60,
    step: s.step === true ? "end" : false,
    lineStyle: { width: 1.5, color, type: dashFor(plan, s) },
    itemStyle: { color },
    emphasis: { focus: "series", lineStyle: { width: 4 } },
    labelLayout: { moveOverlap: "shiftY" },
    // always set: a series that keeps its id would keep the old fill
    areaStyle: {
      opacity:
        s.fill === true || s.mark === "area" || s.mark === "ridge" ? 0.22 : 0,
    },
    data: markData(s, plan, dim, xy).map((datum, i, all) =>
      labelled && i === all.length - 1
        ? {
            ...datum,
            label: {
              show: true,
              formatter: s.name,
              position: "right" as const,
              color,
            },
          }
        : datum,
    ),
  };
  return out;
};

const scatterBuilder: Builder = (plan, s, dim) => {
  const color = colorOfSeries(s);
  const out: ScatterSeriesOption = {
    ...envelope(s),
    type: "scatter",
    symbol: "circle",
    symbolSize: 7,
    itemStyle: { color },
    emphasis: { focus: "series" },
    data: markData(s, plan, dim, xy),
  };
  return out;
};

const barBuilder: Builder = (plan, s, dim) => {
  const out: BarSeriesOption = {
    ...envelope(s),
    type: "bar",
    stack: s.stack ?? "",
    itemStyle: { color: colorOfSeries(s) },
    emphasis: { focus: "series" },
    data: markData(s, plan, dim, xy),
  };
  return out;
};

const boxBuilder: Builder = (plan, s, dim) => {
  const color = colorOfSeries(s);
  const out: BoxplotSeriesOption = {
    ...envelope(s),
    type: "boxplot",
    itemStyle: { color: "transparent", borderColor: color, borderWidth: 1.5 },
    data: markData(s, plan, dim, m => [...(m.box ?? [])]),
  };
  return out;
};

const heatBuilder: Builder = (plan, s, dim) => {
  const out: HeatmapSeriesOption = {
    ...envelope(s),
    type: "heatmap",
    data: markData(s, plan, dim, m => [m.x ?? 0, m.y ?? 0, m.value ?? 0]),
  };
  return out;
};

const CARTESIAN: Partial<Record<MarkKind, Builder>> = {
  line: lineBuilder,
  area: lineBuilder,
  ridge: lineBuilder,
  point: scatterBuilder,
  bar: barBuilder,
  box: boxBuilder,
  range: boxBuilder,
  heat: heatBuilder,
  cells: heatBuilder,
};

export function cartesianSeries(
  plan: ChartPlan,
  s: PlanSeries,
  dim: Dim,
  labelled: boolean,
): SeriesOption {
  const build = CARTESIAN[s.mark];
  if (build === undefined)
    throw new Error(`mark ${s.mark} is not drawn on cartesian axes`);
  return build(plan, s, dim, labelled);
}
