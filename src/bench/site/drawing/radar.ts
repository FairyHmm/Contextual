import type { EChartsOption, RadarSeriesOption } from "echarts";

import type {
  ChartMark,
  ChartPlan,
  PlanSeries,
} from "../../core/findings/spec.ts";
import { datumName } from "./datum.ts";
import { colorOfSeries, envelope } from "./series.ts";
import { INK } from "./theme.ts";

// Radar option and series: one polygon per method over the N spokes.

function radarSeries(s: PlanSeries): RadarSeriesOption {
  const color = colorOfSeries(s);
  const name = s.marks.map(datumName).join(" · ");
  return {
    ...envelope(s),
    type: "radar",
    lineStyle: { width: 1.5, color },
    itemStyle: { color },
    areaStyle: { opacity: 0.08 },
    data: [{ id: s.key, name, value: s.marks.map(m => m.y ?? 0) }],
  };
}

export function radarOption(
  plan: ChartPlan,
  marks: readonly ChartMark[],
): EChartsOption {
  const values = marks.map(m => m.y ?? 0);
  const lo = Math.min(0, ...values);
  const hi = Math.max(1, ...values);
  return {
    radar: {
      axisName: INK,
      indicator: (plan.indicators ?? []).map(name => ({
        name,
        min: lo,
        max: hi,
      })),
    },
    series: plan.series.map(radarSeries),
  };
}
