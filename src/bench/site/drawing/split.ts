import type { EChartsOption, SeriesOption } from "echarts";

import { isRecord } from "../../core/results/guard.ts";
import { columnLabel } from "../../core/results/labels.ts";
import { type Table, pickRows, textCol } from "../../core/results/table.ts";
import { groupBy } from "../../core/stats/group.ts";
import { sortedKeys } from "../../core/stats/query.ts";
import { dataOf, optionSeries, optionX, optionY } from "./read.ts";
import { FIT_LOG, INK } from "./theme.ts";

// Small panels as one more axis: rows are split by the panels slot column,
// each part is drawn the usual way, and all panels share one y range.

const MAX_PANELS = 12;

type Draw = (t: Table) => EChartsOption | null;

const parts = (t: Table, col: string): [string, Table][] => {
  if (col === "" || t.cols[col] === undefined) return [];
  const keys = textCol(t, col);
  const rows = Array.from({ length: t.n }, (_, i) => i);
  const grouped = groupBy(rows, i => keys[i] ?? "");
  return sortedKeys([...grouped.keys()])
    .slice(0, MAX_PANELS)
    .map(key => [key, pickRows(t, grouped.get(key) ?? [])]);
};

const isArray = (v: unknown): v is readonly unknown[] => Array.isArray(v);

/** The y values of every panel, for one shared range. */
function ys(options: readonly EChartsOption[]): number[] {
  const out: number[] = [];
  for (const o of options)
    for (const s of optionSeries(o))
      for (const d of dataOf(s)) {
        if (!isRecord(d)) continue;
        const val = d["value"];
        const v = isArray(val) ? val[1] : undefined;
        if (typeof v === "number") out.push(v);
      }
  return out;
}

function panelSeries(s: SeriesOption, key: string, i: number): SeriesOption {
  const id = isRecord(s) && typeof s["id"] === "string" ? s["id"] : "";
  return Object.assign({}, s, {
    id: `${key}/${id}`,
    xAxisIndex: i,
    yAxisIndex: i,
    endLabel: { show: false },
  });
}

export function split(t: Table, col: string, draw: Draw): EChartsOption | null {
  if (col === "") return draw(t);
  const drawn = parts(t, col).flatMap(([key, part]) => {
    const option = draw(part);
    return option === null ? [] : [{ key, option }];
  });
  const first = drawn[0]?.option;
  if (first === undefined) return null;
  const firstY = optionY(first)[0];
  // radar and sankey have no axes to lay out in panels
  if (firstY === undefined) return draw(t);
  const columns = Math.ceil(Math.sqrt(drawn.length));
  const lines = Math.ceil(drawn.length / columns);
  const all = ys(drawn.map(d => d.option));
  const range =
    all.length === 0
      ? {}
      : firstY.type === "log"
        ? {
            min: FIT_LOG.min({ min: Math.min(...all) }),
            max: FIT_LOG.max({ max: Math.max(...all) }),
          }
        : { min: Math.min(...all, 0), max: Math.max(...all) };
  const place = (i: number): { left: number; top: number } => ({
    left: (i % columns) * (100 / columns),
    top: Math.floor(i / columns) * (92 / lines),
  });
  return {
    ...first,
    legend: { show: true, bottom: 0, type: "scroll", textStyle: INK },
    title: drawn.map((d, i) => ({
      text: `${columnLabel(col)} ${d.key}`,
      left: `${place(i).left + 6}%`,
      top: `${place(i).top}%`,
      textStyle: { ...INK, fontSize: 13 },
    })),
    grid: drawn.map((_, i) => ({
      left: `${place(i).left + 6}%`,
      top: `${place(i).top + 5}%`,
      width: `${100 / columns - 9}%`,
      height: `${92 / lines - 13}%`,
    })),
    xAxis: drawn.map((d, i) => ({
      ...optionX(d.option)[0],
      gridIndex: i,
      name: "",
    })),
    yAxis: drawn.map((d, i) => ({
      ...optionY(d.option)[0],
      ...range,
      gridIndex: i,
      name: "",
    })),
    series: drawn.flatMap((d, i) =>
      optionSeries(d.option).map(s => panelSeries(s, d.key, i)),
    ),
  };
}
