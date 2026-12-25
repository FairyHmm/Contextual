import type {
  ChartMark,
  ChannelValue,
  MarkKind,
  PlanSeries,
} from "../../core/findings/spec.ts";
import { columnLabel } from "../../core/results/labels.ts";
import type { Env, Row } from "./env.ts";
import { byMethod } from "./env.ts";

// Keyed mark and series constructors shared by every planner mode.

export const ch = (value: number | string, label: string): ChannelValue => ({
  value,
  label,
});

export const num = (v: number): string =>
  Number.isInteger(v) ? String(v) : v.toFixed(2);

export const cv = (col: string, value: number | string): ChannelValue => ({
  value,
  label: `${columnLabel(col)} ${typeof value === "number" ? num(value) : value}`,
});

export function mark(
  key: string,
  seriesKey: string,
  focus: boolean,
  patch: Partial<Omit<ChartMark, "key" | "seriesKey" | "focus">> = {},
): ChartMark {
  return { key, seriesKey, focus, channels: {}, ...patch };
}

export function makeSeries(
  key: string,
  name: string,
  markKind: MarkKind,
  marks: readonly ChartMark[],
  extra: Partial<
    Pick<PlanSeries, "step" | "fill" | "stack" | "color" | "horizontal">
  > = {},
): PlanSeries {
  return { key, name, mark: markKind, marks, ...extra };
}

/** One series per method; `build` receives that method's rows and focus. */
export function methodSeries(
  e: Env,
  rows: readonly Row[],
  build: (
    m: string,
    a: readonly Row[],
    focused: boolean,
  ) => readonly ChartMark[],
  kind: MarkKind = "line",
): PlanSeries[] {
  return byMethod(rows).map(([m, a]) =>
    makeSeries(
      m,
      m,
      kind,
      build(
        m,
        a,
        a.some(r => e.focus.has(r.i)),
      ),
    ),
  );
}

export const axesChannels = (
  e: Env,
  x: number,
  y: number,
  yLabel = columnLabel(e.yCol),
): Record<string, ChannelValue> => ({
  x: cv(e.xCol, x),
  y: cv(yLabel, y),
});
