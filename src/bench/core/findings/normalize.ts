import { isRecord } from "../results/guard.ts";
import { OPS, type Filter, type Op } from "../stats/query.ts";
import { AGGS, STATS, type Agg } from "../stats/stats.ts";
import {
  COMPARE_KINDS,
  DEFAULT_SPEC,
  LAYOUT_KINDS,
  MARK_KINDS,
  TABLE_KINDS,
} from "./spec.ts";
import type {
  ChartSpec,
  ChartSteps,
  CompareKind,
  Encoding,
  LayoutKind,
  MarkKind,
  SummariseStep,
  TableKind,
} from "./spec.ts";

// Turns untrusted data (URL hash, stored JSON, a user's detector output) into
// a valid ChartSpec: every field is checked and defaulted, nothing is asserted.

const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T =>
  list.find(x => x === v) ?? d;

const text = (v: unknown, d: string): string => (typeof v === "string" ? v : d);
const posInt = (v: unknown, d: number): number =>
  typeof v === "number" && Number.isInteger(v) && v > 0 ? v : d;
const flag = (v: unknown, d: boolean): boolean =>
  typeof v === "boolean" ? v : d;

function filterOf(raw: unknown): Filter | null {
  if (!isRecord(raw)) return null;
  const col = text(raw["col"], "");
  if (col === "") return null;
  return {
    col,
    op: oneOf<Op>(raw["op"], OPS, "="),
    value: text(raw["value"], ""),
  };
}

function filterList(raw: unknown, d: readonly Filter[]): readonly Filter[] {
  if (!Array.isArray(raw)) return d;
  return raw.map(filterOf).filter(f => f !== null);
}

const measures = (
  raw: unknown,
  d: string | readonly string[] | undefined,
): string | readonly string[] => {
  if (Array.isArray(raw))
    return raw.filter((s): s is string => typeof s === "string");
  if (typeof raw === "string") return raw;
  return d ?? "";
};

function encodeOf(raw: unknown, d: Encoding): Encoding {
  const r = isRecord(raw) ? raw : {};
  return {
    x: text(r["x"], d.x ?? ""),
    y: measures(r["y"], d.y),
    color: text(r["color"], d.color ?? ""),
    shade: text(r["shade"], d.shade ?? ""),
    size: text(r["size"], d.size ?? ""),
    shape: text(r["shape"], d.shape ?? ""),
    detail: text(r["detail"], d.detail ?? ""),
    split: text(r["split"], d.split ?? ""),
    panels: text(r["panels"], d.panels ?? ""),
    source: text(r["source"], d.source ?? ""),
    target: text(r["target"], d.target ?? ""),
  };
}

function summariseOf(raw: unknown): SummariseStep | undefined {
  if (!isRecord(raw)) return undefined;
  const measure = measures(raw["measure"], "");
  const empty =
    typeof measure === "string" ? measure === "" : measure.length === 0;
  if (empty) return undefined;
  return { measure, stat: oneOf(raw["stat"], STATS, "median") };
}

function stepsOf(raw: unknown, d: ChartSteps): ChartSteps {
  const r = isRecord(raw) ? raw : {};
  const keep = r["keep"] === undefined ? d.keep : filterList(r["keep"], []);
  const split = text(r["split"], d.split ?? "");
  const group = text(r["group"], d.group ?? "");
  const summarise = summariseOf(r["summarise"]) ?? d.summarise;
  const baseline = text(r["baseline"], d.baseline ?? "");
  return {
    ...(keep === undefined ? {} : { keep }),
    ...(split === "" ? {} : { split }),
    ...(group === "" ? {} : { group }),
    ...(summarise === undefined ? {} : { summarise }),
    compare: oneOf<CompareKind>(r["compare"], COMPARE_KINDS, d.compare),
    ...(baseline === "" ? {} : { baseline }),
  };
}

export function normalizeSpec(raw: unknown): ChartSpec {
  const r = isRecord(raw) ? raw : {};
  const d = DEFAULT_SPEC;
  const sessions = Array.isArray(r["sessions"])
    ? r["sessions"].filter((s): s is string => typeof s === "string")
    : d.sessions;
  return {
    sessions,
    table: oneOf<TableKind>(r["table"], TABLE_KINDS, d.table),
    form: text(r["form"], d.form),
    title: text(r["title"], d.title),
    mark: oneOf<MarkKind>(r["mark"], MARK_KINDS, d.mark),
    layout: oneOf<LayoutKind>(r["layout"], LAYOUT_KINDS, d.layout),
    encode: encodeOf(r["encode"], d.encode),
    steps: stepsOf(r["steps"], d.steps),
    agg: oneOf<Agg>(r["agg"], AGGS, d.agg),
    bins: posInt(r["bins"], d.bins),
    cap: posInt(r["cap"], d.cap),
    focus: filterList(r["focus"], d.focus),
    logX: flag(r["logX"], d.logX),
    logY: flag(r["logY"], d.logY),
  };
}
