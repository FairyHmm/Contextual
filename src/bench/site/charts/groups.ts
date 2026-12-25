import type { ChartMark, PlanSeries } from "../../core/findings/spec.ts";
import { columnLabel } from "../../core/results/labels.ts";
import { growth, relativeTo } from "../../core/stats/compare.ts";
import { sortedKeys } from "../../core/stats/query.ts";
import type { Env, ModeResult } from "./env.ts";
import {
  baselineMap,
  measureList,
  rawPoints,
  seriesRows,
  totalsByX,
  xAxisOf,
  xKeyOf,
} from "./grouped.ts";
import { ch, makeSeries, num } from "./marks.ts";

// The shared grouped pipeline: keep -> group -> summarise -> compare -> marks.
// Every chart whose steps summarise a measure runs here.

function comparePoints(
  e: Env,
  pts: readonly ChartMark[],
  xIsCat: boolean,
  labels: readonly string[] | null,
  baseline: Map<string, number>,
  sKey: string | undefined,
): ChartMark[] {
  const compare = e.spec.steps.compare;
  if (compare === "ratio") {
    return pts.flatMap(p => {
      const xKey = xIsCat ? (labels?.[p.x ?? -1] ?? "") : String(p.x);
      const ref =
        sKey === undefined ? undefined : baseline.get(`${sKey}|${xKey}`);
      const ratio = relativeTo(p.y ?? Number.NaN, ref);
      if (ratio === null || !Number.isFinite(ratio)) return [];
      return [
        {
          ...p,
          y: ratio,
          channels: {
            ...p.channels,
            y: ch(ratio, `ratio ${ratio.toFixed(2)}`),
          },
        },
      ];
    });
  }
  if (compare === "slope") {
    const ordered = [...pts].sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    return ordered.slice(1).flatMap((p, i) => {
      const prev = ordered[i];
      if (prev === undefined) return [];
      const a = prev.y ?? Number.NaN;
      const b = p.y ?? Number.NaN;
      if (!(a > 0 && b > 0) || !Number.isFinite(a) || !Number.isFinite(b))
        return [];
      const exp = growth([prev.x ?? 0, a], [p.x ?? 0, b]);
      return [
        {
          ...p,
          y: exp,
          channels: {
            ...p.channels,
            y: ch(exp, `exponent ${exp.toFixed(2)}`),
          },
        },
      ];
    });
  }
  return [...pts];
}

function yLabelOf(e: Env, measure: string, stat: string): string {
  const compare = e.spec.steps.compare;
  if (compare === "ratio")
    return `ratio of ${columnLabel(measure)} to ${e.spec.steps.baseline ?? ""}, same run`;
  if (compare === "slope") return `growth exponent of ${columnLabel(measure)}`;
  if (stat === "share")
    return e.spec.table === "frames" ? "share of frames" : "share of rows";
  return `${stat} of ${columnLabel(measure)}`;
}

/** Plan any spec whose data steps produce one value per group. */
export function groupsMode(e: Env): ModeResult {
  const spec = e.spec;
  const summary = spec.steps.summarise;
  const stat = summary?.stat ?? spec.agg;
  const measures = summary === undefined ? e.yCols : measureList(e);
  const x = xAxisOf(e);
  const totals = stat === "share" ? totalsByX(e, x) : new Map<string, number>();
  const firstMeasure = measures[0] ?? "";
  const series = seriesRows(e, measures);
  const baseline =
    spec.steps.compare === "ratio"
      ? baselineMap(e, firstMeasure, x, stat)
      : new Map<string, number>();
  const yLabel = yLabelOf(e, firstMeasure, stat);
  const out: PlanSeries[] = series.map(s => {
    const raw = rawPoints(e, s, x, stat, totals);
    const first = s.rows[0];
    const sKey = first === undefined ? undefined : `${first.s}|${first.run}`;
    let pts = comparePoints(e, raw, x.isCat, x.labels, baseline, sKey);
    pts = pts.map(p => ({
      ...p,
      channels: {
        ...p.channels,
        y: ch(
          p.y ?? Number.NaN,
          stat === "share" && spec.steps.compare === "none"
            ? `${((p.y ?? 0) * 100).toFixed(0)}%`
            : `${yLabel} ${num(p.y ?? Number.NaN)}`,
        ),
      },
    }));
    return makeSeries(s.key, s.name, spec.mark, pts, {
      ...(spec.mark === "area" || spec.mark === "ridge" ? { fill: true } : {}),
      ...(stat === "share" ? { stack: "share" } : {}),
    });
  });
  const indicators = x.isCat
    ? (x.labels ?? [])
    : sortedKeys(
        [...new Set(e.rowList.map(r => xKeyOf(e, r, x)))].filter(
          k => k !== "NaN",
        ),
      );
  return {
    series: out,
    xLabel: columnLabel(e.xCol),
    yLabel,
    ...(x.isCat ? { xTicks: x.labels ?? [] } : {}),
    indicators,
  };
}
