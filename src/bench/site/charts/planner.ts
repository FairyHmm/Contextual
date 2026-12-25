import type { CustomDefs } from "../../core/findings/definitions.ts";
import { shapeOf } from "../../core/findings/marks.ts";
import type { ChartPlan, ChartSpec } from "../../core/findings/spec.ts";
import { messageOf } from "../../core/results/guard.ts";
import { columnLabel } from "../../core/results/labels.ts";
import type { Table } from "../../core/results/table.ts";
import { createEnv, type Env, type ModeBuilder } from "./env.ts";
import { flowMode } from "./flows.ts";
import { gridMode } from "./grid.ts";
import { groupsMode } from "./groups.ts";
import { compilePlot } from "./plot.ts";
import { histMode, observationsMode } from "./points.ts";
import { boxMode } from "./profiles.ts";

// Turns a ChartSpec and its table into keyed marks. The data pipeline is
// chosen from the spec's steps/slots (its data shape), never from its mark;
// the mark only draws the shapes it declares. Keys come from the row/group
// entity so ECharts can morph compatible views.

const modeFor = (e: Env): ModeBuilder => {
  const shape = shapeOf(e.spec);
  if (shape === "flows") return flowMode;
  if (shape === "grid") return gridMode;
  if (shape === "histogram") return histMode;
  if (shape === "distribution") return boxMode;
  if (shape === "groups") return groupsMode;
  return observationsMode;
};

/** Plans a chart spec into keyed marks, series and labels. */
export function planChart(spec: ChartSpec, t: Table): ChartPlan {
  const e = createEnv(spec, t);
  const r = modeFor(e)(e);
  return {
    spec,
    series: r.series.map(s => ({ ...s, mark: spec.mark })),
    xLabel: r.xLabel ?? columnLabel(e.xCol),
    yLabel: r.yLabel ?? columnLabel(e.yCol),
    logX: r.logX ?? spec.logX,
    logY: r.logY ?? spec.logY,
    xTicks: r.xTicks === undefined ? e.cat : r.xTicks,
    yTicks: r.yTicks ?? null,
    indicators: r.indicators ?? null,
    rows: e.rows.length,
    total: t.n,
    notes: e.notes,
  };
}

export type PlanResult = { plan: ChartPlan } | { error: string };

/**
 * Plans a custom plot when `plotId` names one, else the spec's chart. A thrown
 * custom plot becomes a readable error, not a crash.
 */
export function planAny(
  spec: ChartSpec,
  table: Table,
  defs: CustomDefs,
  plotId: string,
): PlanResult {
  try {
    const plot = defs.plots.find(p => p.id === plotId);
    if (plot === undefined) return { plan: planChart(spec, table) };
    const rows = Array.from({ length: table.n }, (_, i) => i);
    return { plan: compilePlot(plot)(table, rows, spec) };
  } catch (e) {
    return { error: messageOf(e) };
  }
}
