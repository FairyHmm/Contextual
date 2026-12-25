import type { EChartsOption } from "echarts";

import { markDef } from "../../core/findings/marks.ts";
import type { ChartPlan } from "../../core/findings/spec.ts";
import { AXIS_TEXT, FIT_LOG, GRID_LINE, INK } from "./theme.ts";

// Axis construction for cartesian, category and matrix charts.

type XAxis = NonNullable<EChartsOption["xAxis"]>;
type YAxis = NonNullable<EChartsOption["yAxis"]>;

const axisName = (name: string, editable: boolean): object => ({
  name: name === "" ? "" : `${name}${editable ? " ▾" : ""}`,
  triggerEvent: editable,
  nameLocation: "middle",
  nameGap: name === "" ? 0 : 34,
  nameTextStyle: INK,
});

const valueProps = (name: string, log: boolean, editable: boolean): object => ({
  type: log ? "log" : "value",
  scale: true,
  ...(log ? FIT_LOG : {}),
  ...axisName(name, editable),
  axisLabel: AXIS_TEXT,
  splitLine: GRID_LINE,
});

const categoryProps = (
  name: string,
  ticks: readonly string[],
  editable: boolean,
): object => ({
  type: "category",
  data: [...ticks],
  ...axisName(name, editable),
  axisLabel: { ...AXIS_TEXT, fontSize: 11 },
  splitLine: GRID_LINE,
});

export function axes(plan: ChartPlan): { xAxis: XAxis; yAxis: YAxis } {
  const horizontal = plan.series.some(s => s.horizontal === true);
  const slots = markDef(plan.spec.mark).slots;
  const editable = (key: "x" | "y"): boolean => slots.some(s => s.key === key);
  if (plan.spec.layout === "matrix")
    return {
      xAxis: {
        ...categoryProps(plan.xLabel, plan.xTicks ?? [], editable("x")),
      },
      yAxis: {
        ...categoryProps(plan.yLabel, plan.yTicks ?? [], editable("y")),
      },
    };
  if (horizontal)
    return {
      xAxis: { ...valueProps(plan.xLabel, plan.logX, editable("x")) },
      yAxis: {
        ...categoryProps("", plan.yTicks ?? [], false),
        inverse: true,
      },
    };
  return {
    xAxis:
      plan.xTicks === null
        ? { ...valueProps(plan.xLabel, plan.logX, editable("x")) }
        : { ...categoryProps(plan.xLabel, plan.xTicks, editable("x")) },
    yAxis:
      plan.yTicks === null
        ? { ...valueProps(plan.yLabel, plan.logY, editable("y")) }
        : { ...categoryProps(plan.yLabel, plan.yTicks, editable("y")) },
  };
}
