import type { Filter } from "../stats/query.ts";
import type { Agg, Stat } from "../stats/stats.ts";

// One chart, as data: a mark, a layout, channels bound to columns and a focus
// (only highlights). Forms, findings and the explorer all speak this type;
// site/charts/planner.ts turns it into keyed marks and site/drawing/option.ts
// is the only place that knows ECharts.

export const TABLE_KINDS = ["cells", "frames"] as const;
export type TableKind = (typeof TABLE_KINDS)[number];

export const MARK_KINDS = [
  "point",
  "line",
  "area",
  "bar",
  "box",
  "range",
  "ridge",
  "cells",
  "heat",
  "radar",
  "link",
] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

export const LAYOUT_KINDS = ["cartesian", "polar", "matrix", "flow"] as const;
export type LayoutKind = (typeof LAYOUT_KINDS)[number];

export const COMPARE_KINDS = ["none", "ratio", "slope"] as const;
export type CompareKind = (typeof COMPARE_KINDS)[number];

/** Summarise one or more measures with one statistic. */
export interface SummariseStep {
  readonly measure: string | readonly string[];
  readonly stat: Stat;
}

/**
 * The ordered shaping stages before a mark is drawn: keep rows, split/group
 * them, summarise a measure and compare the result with a baseline.
 */
export interface ChartSteps {
  readonly keep?: readonly Filter[];
  readonly split?: string;
  readonly group?: string;
  readonly summarise?: SummariseStep;
  readonly compare: CompareKind;
  readonly baseline?: string;
}

/** Bindable slots: a column name (or "" for none); `y` may hold measures. */
export interface Encoding {
  readonly x?: string;
  readonly y?: string | readonly string[];
  readonly color?: string;
  readonly shade?: string;
  readonly size?: string;
  readonly shape?: string;
  readonly detail?: string;
  readonly split?: string;
  readonly panels?: string;
  readonly source?: string;
  readonly target?: string;
}

/** Measures bound to the y slot (a single name or a list). */
export const measuresOf = (spec: ChartSpec, raw = true): readonly string[] => {
  const y = spec.encode.y;
  const fromY = typeof y === "string" ? (y === "" ? [] : [y]) : (y ?? []);
  if (!raw) {
    const m = spec.steps.summarise?.measure;
    if (m !== undefined) {
      const fromStep = typeof m === "string" ? (m === "" ? [] : [m]) : m;
      if (fromStep.length > 0) return fromStep;
    }
  }
  return fromY;
};

export interface ChartSpec {
  /** Session ids whose rows are stacked into the table. */
  readonly sessions: readonly string[];
  readonly table: TableKind;
  /** Preset id this chart was opened from. */
  readonly form: string;
  readonly title: string;
  readonly mark: MarkKind;
  readonly layout: LayoutKind;
  readonly encode: Encoding;
  readonly steps: ChartSteps;
  readonly agg: Agg;
  readonly bins: number;
  readonly cap: number;
  /** Highlighted rows; keeps the surrounding context. */
  readonly focus: readonly Filter[];
  readonly logX: boolean;
  readonly logY: boolean;
}

export const DEFAULT_SPEC: ChartSpec = {
  sessions: [],
  table: "cells",
  form: "line",
  title: "How cost grows with N",
  mark: "line",
  layout: "cartesian",
  encode: {
    x: "n",
    y: "frame",
    color: "name",
    shade: "",
    split: "",
    panels: "",
  },
  steps: {
    summarise: { measure: "frame", stat: "median" },
    compare: "none",
  },
  agg: "median",
  bins: 60,
  cap: 30000,
  focus: [],
  logX: true,
  logY: true,
};
/** One semantic channel value with the text a tooltip should show. */
export interface ChannelValue {
  readonly value: number | string;
  readonly label: string;
}
/**
 * One drawn mark, keyed by data/group entity (not array position) so ECharts
 * can morph between views. Channels carry hover text for every encoding.
 */
export interface ChartMark {
  readonly key: string;
  readonly seriesKey: string;
  readonly groupKey?: string;
  /** Semantic identity used for per-mark colour; defaults to the series. */
  readonly colorKey?: string;
  readonly focus: boolean;
  /** Source-row filters that select this mark, for click-to-focus. */
  readonly filters?: readonly Filter[];
  readonly x?: number;
  readonly y?: number;
  readonly value?: number;
  /** Boxplot quantiles: p05, p25, p50, p75, p95. */
  readonly box?: readonly number[];
  readonly channels: Readonly<Record<string, ChannelValue>>;
}
export interface PlanSeries {
  readonly key: string;
  readonly name: string;
  readonly mark: MarkKind;
  readonly marks: readonly ChartMark[];
  /** Line-specific presentation. */
  readonly step?: boolean;
  readonly fill?: boolean;
  readonly stack?: string;
  readonly color?: string;
  /** Bars drawn from the y category axis. */
  readonly horizontal?: boolean;
}
export interface ChartPlan {
  readonly spec: ChartSpec;
  readonly series: readonly PlanSeries[];
  readonly xLabel: string;
  readonly yLabel: string;
  readonly logX: boolean;
  readonly logY: boolean;
  /** Category labels for a string x axis (index = position). */
  readonly xTicks: readonly string[] | null;
  readonly yTicks: readonly string[] | null;
  /** Radar spoke labels, in mark order. */
  readonly indicators: readonly string[] | null;
  readonly rows: number;
  readonly total: number;
  readonly notes: readonly string[];
}
export const MAX_GROUPS = 24;
