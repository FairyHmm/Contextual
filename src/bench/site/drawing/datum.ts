import type {
  ChartMark,
  ChartPlan,
  PlanSeries,
} from "../../core/findings/spec.ts";
import { colorOf } from "./theme.ts";
import { markLabel } from "./tooltip.ts";

// Per-mark ECharts data items: stable ids, hover names, focus/dim styles,
// and size/shape channel decoration.

interface DatumStyle {
  readonly opacity?: number;
  readonly color?: string;
  readonly borderColor?: string;
  readonly borderWidth?: number;
}

interface Datum<V extends number | number[]> {
  readonly id: string;
  readonly groupId: string;
  readonly name: string;
  readonly value: V;
  readonly symbolSize?: number;
  readonly symbol?: string;
  readonly itemStyle?: DatumStyle;
}

const SYMBOLS = [
  "circle",
  "rect",
  "triangle",
  "diamond",
  "roundRect",
  "pin",
  "arrow",
];

const symbolOf = (value: string): string => {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SYMBOLS[h % SYMBOLS.length] ?? "circle";
};

const sizeOf = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(5, Math.min(26, 4 + Math.sqrt(Math.max(0, value)) / 3))
    : undefined;

/** The common hover name: the mark's channel labels. */
export const datumName = (mark: ChartMark): string => markLabel(mark);

function styleOf(mark: ChartMark, dimmed: boolean): DatumStyle | undefined {
  const color =
    mark.colorKey === undefined ? undefined : colorOf(mark.colorKey);
  const style: DatumStyle = {
    ...(color === undefined ? {} : { color }),
    ...(mark.focus
      ? { opacity: 1, borderColor: "#fff", borderWidth: 2 }
      : dimmed
        ? { opacity: 0.22 }
        : {}),
  };
  return Object.keys(style).length === 0 ? undefined : style;
}

function datumOf<V extends number | number[]>(
  mark: ChartMark,
  series: PlanSeries,
  dimmed: boolean,
  value: V,
): Datum<V> {
  const style = styleOf(mark, dimmed);
  const size = sizeOf(mark.channels["size"]?.value);
  const shape = mark.channels["shape"]?.value;
  return {
    id: mark.key,
    groupId: mark.groupKey ?? series.key,
    name: datumName(mark),
    value,
    ...(size === undefined ? {} : { symbolSize: size }),
    ...(typeof shape === "string" && shape !== ""
      ? { symbol: symbolOf(shape) }
      : {}),
    ...(style === undefined ? {} : { itemStyle: style }),
  };
}

export function markData<V extends number | number[]>(
  s: PlanSeries,
  plan: ChartPlan,
  dim: (mark: ChartMark) => boolean,
  valueOf: (mark: ChartMark) => V,
): Datum<V>[] {
  void plan;
  return s.marks.map(m => datumOf(m, s, dim(m), valueOf(m)));
}
