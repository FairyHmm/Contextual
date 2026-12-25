import type { EChartsOption } from "echarts";

import type { CustomDefs } from "../../core/findings/definitions.ts";
import { tableForSpec } from "../../core/findings/preset.ts";
import type { ChartPlan, ChartSpec } from "../../core/findings/spec.ts";
import { isRecord } from "../../core/results/guard.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import { type Table, pickRows } from "../../core/results/table.ts";
import { joinSessions, perRun } from "../charts/series.ts";
import { planOption } from "./draw.ts";
import { recordsOf } from "./read.ts";
import { split } from "./split.ts";

// Previews and validity for both the chart picker and findings. Every preview
// goes through the same spec -> plan -> ECharts path as the main chart.

const SAMPLE = 400;
const previews = new Map<string, EChartsOption | null>();

const cacheKey = (
  spec: ChartSpec,
  chosen: readonly ExploreSession[],
  defs: CustomDefs,
): string =>
  [
    JSON.stringify(spec),
    chosen.map(s => `${s.id}:${s.cells.n}:${s.frames.n}`).join(","),
    JSON.stringify(defs.columns),
  ].join("|");

export const thin = (t: Table, limit = SAMPLE): Table => {
  const step = Math.ceil(t.n / limit);
  if (step <= 1) return t;
  const keep = Array.from(
    { length: Math.ceil(t.n / step) },
    (_, i) => i * step,
  );
  return pickRows(t, keep);
};

/** A chart with too little shape is not worth a card. */
export function validPlan(plan: ChartPlan): boolean {
  const marks = plan.series.reduce((n, s) => n + s.marks.length, 0);
  if (marks < 2) return false;
  const radar = plan.series.every(s => s.mark === "radar");
  if (radar && plan.series.length < 2) return false;
  return true;
}

function mini(o: EChartsOption): EChartsOption {
  const src: Record<string, unknown> = { ...o };
  const { legend: _l, title: _t, tooltip: _p, ...rest } = src;
  void _l;
  void _t;
  void _p;
  const radar = isRecord(src["radar"])
    ? { ...src["radar"], axisName: { show: false } }
    : undefined;
  const out: Record<string, unknown> = {
    ...rest,
    animation: false,
    ...(Array.isArray(src["grid"])
      ? {}
      : { grid: { left: 6, right: 6, top: 6, bottom: 6 } }),
    xAxis: recordsOf(src["xAxis"]).map(a => ({
      ...a,
      name: "",
      axisLabel: { show: false },
    })),
    yAxis: recordsOf(src["yAxis"]).map(a => ({
      ...a,
      name: "",
      axisLabel: { show: false },
    })),
    ...(radar === undefined ? {} : { radar }),
    series: recordsOf(src["series"]).map(s => ({
      ...s,
      silent: true,
      universalTransition: false,
      markLine: { data: [] },
      endLabel: { show: false },
      label: { show: false },
      ...(s["type"] === "scatter" ? { symbolSize: 3 } : {}),
    })),
  };
  return out;
}

/** Plans and draws a spec from the selected sessions, or null if too thin. */
export function previewOption(
  spec: ChartSpec,
  sessions: readonly ExploreSession[],
  defs: CustomDefs,
): EChartsOption | null {
  const chosen = sessions.filter(s => spec.sessions.includes(s.id));
  const key = cacheKey(spec, chosen, defs);
  const hit = previews.get(key);
  if (hit !== undefined) return hit;
  if (previews.size > 600) previews.clear();
  const table = tableForSpec(spec, chosen);
  const full = table === spec.table ? spec : { ...spec, table };
  const small = chosen.map(s => ({
    ...s,
    [table]: thin(s[table]),
  }));
  const joined = thin(joinSessions(small, table));
  const panels = full.encode.panels ?? "";
  const drawn = split(joined, panels, part =>
    planOption(perRun(full), part, defs, "", validPlan),
  );
  const option = drawn === null ? null : mini(drawn);
  previews.set(key, option);
  return option;
}
