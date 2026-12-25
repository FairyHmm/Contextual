import type { EChartsOption, SeriesOption } from "echarts";

import { isRecord } from "../../core/results/guard.ts";

// Reads the option shapes the explorer splits into panels and previews as
// thumbnails: ECharts accepts one object or an array for axes and series.

type Loose = Record<string, unknown>;
type XSingle = Exclude<NonNullable<EChartsOption["xAxis"]>, readonly unknown[]>;
type YSingle = Exclude<NonNullable<EChartsOption["yAxis"]>, readonly unknown[]>;

const listOf = <T>(v: T | T[] | undefined): T[] =>
  v === undefined ? [] : Array.isArray(v) ? [...v] : [v];

export const recordsOf = (v: unknown): Loose[] => listOf(v).filter(isRecord);

/** Series of an option whether given as one object or an array. */
export const optionSeries = (o: EChartsOption): SeriesOption[] =>
  listOf(o.series);

export const optionX = (o: EChartsOption): XSingle[] => listOf(o.xAxis);

export const optionY = (o: EChartsOption): YSingle[] => listOf(o.yAxis);

export const dataOf = (s: SeriesOption): unknown[] => {
  if (!isRecord(s)) return [];
  const d = s["data"];
  if (!Array.isArray(d)) return [];
  const out: unknown[] = [];
  for (const item of d as readonly unknown[]) out.push(item);
  return out;
};
