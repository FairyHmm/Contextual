import type { EChartsOption } from "echarts";

import type { CustomDefs } from "../../core/findings/definitions.ts";
import type { ChartPlan, ChartSpec } from "../../core/findings/spec.ts";
import type { Table } from "../../core/results/table.ts";
import { type PlanResult, planAny } from "../charts/planner.ts";
import { chartOption } from "./option.ts";

// The one plan → ECharts path used by the stage, previews and thumbnails.

/** A plan result as an option, or null when rejected or errored. */
export function drawPlan(
  result: PlanResult,
  accept: (plan: ChartPlan) => boolean = () => true,
): EChartsOption | null {
  return "plan" in result && accept(result.plan)
    ? chartOption(result.plan)
    : null;
}

/** Plans a spec (its custom plot when selected) and draws it, or null. */
export function planOption(
  spec: ChartSpec,
  table: Table,
  defs: CustomDefs,
  plotId: string,
  accept: (plan: ChartPlan) => boolean = () => true,
): EChartsOption | null {
  return drawPlan(planAny(spec, table, defs, plotId), accept);
}
