import { columnLabel } from "../../core/results/labels.ts";
import { at, isNumeric, numCol, textCol } from "../../core/results/table.ts";
import { sortedKeys } from "../../core/stats/query.ts";
import { aggregate } from "../../core/stats/stats.ts";
import type { Env, ModeResult } from "./env.ts";
import { ch, makeSeries, mark } from "./marks.ts";

// Two-key grids (heat/cells): keep -> group by two keys -> count or summarise.

interface Axis {
  readonly labels: readonly string[];
  readonly index: (value: unknown) => number;
}

const NUM_BINS = 30;

function numericAxis(values: readonly number[], log: boolean): Axis {
  const useLog = log;
  const f = useLog
    ? (v: number) => Math.log10(Math.max(v, 0.1))
    : (v: number) => v;
  const finite = values.filter(Number.isFinite).map(f);
  let lo = Math.min(...finite);
  let hi = Math.max(...finite);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    lo = 0;
    hi = 1;
  }
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const step = (hi - lo) / NUM_BINS;
  const labels = Array.from({ length: NUM_BINS }, (_, i) => {
    const v = lo + (i + 0.5) * step;
    const raw = useLog ? 10 ** v : v;
    return raw.toPrecision(2);
  });
  return {
    labels,
    index: value => {
      const v = Number(value);
      const g = f(Number.isFinite(v) ? v : lo);
      return Math.max(
        0,
        Math.min(NUM_BINS - 1, Math.floor(((g - lo) / (hi - lo)) * NUM_BINS)),
      );
    },
  };
}

function axisOf(e: Env, col: string, log: boolean): Axis {
  const src = e.t.cols[col];
  if (src === undefined || src.length === 0)
    return { labels: [], index: () => 0 };
  if (isNumeric(src)) {
    return numericAxis(
      e.rowList.map(r => at(src, r.i)),
      log,
    );
  }
  const text = textCol(e.t, col);
  const labels = sortedKeys([...new Set(e.rowList.map(r => text[r.i] ?? ""))]);
  const index = new Map(labels.map((l, i) => [l, i]));
  return {
    labels,
    index: v =>
      index.get(
        typeof v === "string" || typeof v === "number" ? String(v) : "",
      ) ?? 0,
  };
}

export function gridMode(e: Env): ModeResult {
  const xCol = e.xCol;
  const yCol = e.yCol;
  const shadeCol = e.spec.encode.shade ?? "";
  const count = shadeCol === "" || shadeCol === "rows";
  const xAxis = axisOf(e, xCol, e.spec.logX);
  const yAxis = axisOf(e, yCol, e.spec.logY);
  const xsrc = xCol === "" ? [] : (e.t.cols[xCol] ?? []);
  const ysrc = yCol === "" ? [] : (e.t.cols[yCol] ?? []);
  const shade = count ? [] : numCol(e.t, shadeCol);
  const stat = e.spec.steps.summarise?.stat ?? e.spec.agg;
  const buckets = new Map<string, { rows: number[] }>();
  for (const r of e.rowList) {
    const xi = xAxis.index(xsrc[r.i]);
    const yi = yAxis.index(ysrc[r.i]);
    const key = `${xi}|${yi}`;
    const hit = buckets.get(key) ?? { rows: [] };
    hit.rows.push(r.i);
    buckets.set(key, hit);
  }
  const ids = textCol(e.t, "id");
  const marks = [...buckets].map(([key, b]) => {
    const [xi = 0, yi = 0] = key.split("|").map(Number);
    const values = count
      ? []
      : b.rows.map(i => Math.abs(shade[i] ?? Number.NaN));
    const value = count
      ? b.rows.length
      : stat === "share"
        ? b.rows.length / Math.max(1, e.rowList.length)
        : aggregate(values.filter(Number.isFinite), stat);
    const rowIds = b.rows.map(i => ids[i] ?? "").filter(s => s !== "");
    return mark(
      key,
      "cells",
      e.rowList.some(r => e.focus.has(r.i) && b.rows.includes(r.i)),
      {
        x: xi,
        y: yi,
        value,
        channels: {
          x: ch(
            xAxis.labels[xi] ?? xi,
            `${columnLabel(xCol)} ${xAxis.labels[xi] ?? xi}`,
          ),
          y: ch(
            yAxis.labels[yi] ?? yi,
            `${columnLabel(yCol)} ${yAxis.labels[yi] ?? yi}`,
          ),
          value: ch(
            value,
            `${count ? "count" : columnLabel(shadeCol)} ${value.toFixed(1)}`,
          ),
        },
        ...(rowIds.length === 0
          ? {}
          : {
              filters: [
                { col: "id", op: "in" as const, value: rowIds.join(",") },
              ],
            }),
      },
    );
  });
  return {
    series: [makeSeries("cells", "cells", e.spec.mark, marks)],
    xLabel: columnLabel(xCol),
    yLabel: columnLabel(yCol),
    xTicks: xAxis.labels,
    yTicks: yAxis.labels,
    logX: false,
    logY: false,
  };
}
