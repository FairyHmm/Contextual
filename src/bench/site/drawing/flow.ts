import type { SankeySeriesOption } from "echarts";

import type { PlanSeries } from "../../core/findings/spec.ts";
import { datumName } from "./datum.ts";
import { envelope } from "./series.ts";
import { INK, PALETTE, colorOf } from "./theme.ts";

// Sankey series: marks carry source/target channel values and a flow weight.

export function flowSeries(s: PlanSeries): SankeySeriesOption {
  const links = s.marks.map(m => ({
    id: m.key,
    source: String(m.channels["source"]?.value ?? ""),
    target: String(m.channels["target"]?.value ?? ""),
    value: m.value ?? 0,
    name: datumName(m),
  }));
  const names = [...new Set(links.flatMap(l => [l.source, l.target]))];
  const ends = new Set(links.map(l => l.target));
  return {
    ...envelope(s),
    type: "sankey",
    label: INK,
    lineStyle: { color: "gradient", opacity: 0.35 },
    data: names.map(name => ({
      name,
      itemStyle: { color: ends.has(name) ? colorOf(name) : PALETTE.series[7] },
    })),
    links,
  };
}
