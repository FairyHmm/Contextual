import { columnLabel } from "../../core/results/labels.ts";
import { at, numCol } from "../../core/results/table.ts";
import { quantile } from "../../core/stats/math.ts";
import { eq } from "../../core/stats/query.ts";
import { type Env, type ModeResult, groupColOf } from "./env.ts";
import { ch, makeSeries, mark } from "./marks.ts";

// Distribution profiles: all values per group, quantiles drawn as boxes or
// ranges. Rows are kept and grouped by the data steps before they arrive here.

const QUANTILES = [0.05, 0.25, 0.5, 0.75, 0.95] as const;

const labelOf = (col: string): string =>
  col === "series" ? "method" : columnLabel(col);

export function boxMode(e: Env): ModeResult {
  const measures =
    e.yCols.length > 0 ? [...e.yCols] : e.xCol === "" ? [] : [e.xCol];
  if (measures.length === 0) return { series: [] };
  const col = groupColOf(e.spec, e.t);
  const multi = measures.length > 1;
  const first = measures[0] ?? "";
  const firstValues = numCol(e.t, first);
  const byKey = new Map(e.groups);
  const order = e.groups
    .map(([key, idx]) => {
      const ms = idx
        .map(i => at(firstValues, i))
        .filter(v => Number.isFinite(v));
      return { key, med: quantile(ms, 0.5) };
    })
    .sort((a, b) => b.med - a.med)
    .map(g => g.key);
  const series = measures.map(measure => {
    const values = numCol(e.t, measure);
    const seriesKey = multi
      ? `${measure}|${col === "" ? "all" : col}`
      : col === ""
        ? "all"
        : col;
    const name = multi
      ? `${columnLabel(measure)}${col === "" ? "" : ` · ${labelOf(col)}`}`
      : columnLabel(measure);
    const marks = order.map((key, i) => {
      const idx = byKey.get(key) ?? [];
      const ms = idx.map(j => at(values, j)).filter(v => Number.isFinite(v));
      const box = QUANTILES.map(q => quantile(ms, q));
      const id = multi ? `${key}|${measure}` : key;
      return mark(
        id,
        seriesKey,
        idx.some(j => e.focus.has(j)),
        {
          x: i,
          y: box[2] ?? Number.NaN,
          box,
          colorKey: key,
          channels: {
            method: ch(key, `${labelOf(col === "" ? "name" : col)} ${key}`),
            ...(multi ? { measure: ch(measure, columnLabel(measure)) } : {}),
            median: ch(box[2] ?? 0, `median ${(box[2] ?? 0).toFixed(1)} ms`),
          },
          ...(col === "" ? {} : { filters: [eq(col, key)] }),
        },
      );
    });
    return makeSeries(seriesKey, name, e.spec.mark, marks);
  });
  return {
    series,
    xLabel: columnLabel(e.xCol),
    yLabel: multi ? measures.map(columnLabel).join(" / ") : columnLabel(first),
    xTicks: order,
  };
}
