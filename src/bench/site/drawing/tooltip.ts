import type { EChartsOption } from "echarts";

import type { ChartMark, ChannelValue } from "../../core/findings/spec.ts";
import { isRecord } from "../../core/results/guard.ts";
import { columnLabel } from "../../core/results/labels.ts";

// Hover text built from channel labels, never raw ECharts arrays.

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const isChannel = (v: unknown): v is ChannelValue =>
  isRecord(v) && typeof v["label"] === "string";

export const markLabel = (mark: ChartMark): string =>
  Object.values(mark.channels)
    .filter(isChannel)
    .map(c => c.label)
    .filter(s => s !== "")
    .join(" · ");

const num = (v: unknown): string =>
  typeof v === "number"
    ? v.toLocaleString("en", { maximumSignificantDigits: 3 })
    : typeof v === "string"
      ? v
      : "";

const text = (v: unknown): string => (typeof v === "string" ? v : "");

const yOf = (p: Record<string, unknown>): unknown =>
  Array.isArray(p["value"]) ? p["value"][1] : p["value"];

/** Everything known about one mark, a fact per line. */
function itemTip(p: unknown): string {
  if (!isRecord(p)) return "";
  const series = text(p["seriesName"]);
  const data = isRecord(p["data"]) ? p["data"] : {};
  const name = text(data["name"]) || text(p["name"]);
  const facts = name.split(" · ").filter(f => f !== "" && !f.endsWith(series));
  if (facts.length === 0) facts.push(num(yOf(p)));
  return [`<b>${esc(series)}</b>`, ...facts.map(esc)].join("<br/>");
}

/** All series at one x: the x once, then values from largest to smallest. */
function axisTip(list: readonly unknown[], x: string, y: string): string {
  const rows = list.filter(isRecord);
  const first = rows[0];
  if (first === undefined) return "";
  const value: unknown = first["value"];
  const at: unknown = Array.isArray(value) ? value[0] : "";
  const lines = rows
    .toSorted((a, b) => Number(yOf(b)) - Number(yOf(a)))
    .slice(0, 16)
    .map(
      p =>
        `${text(p["marker"])}${esc(text(p["seriesName"]))} <b>${num(yOf(p))}</b>`,
    );
  return [
    `${esc(columnLabel(x))} ${num(at)}`,
    `<i>${esc(y)}</i>`,
    ...lines,
  ].join("<br/>");
}

export function tipText(params: unknown, x = "x", y = "y"): string {
  return Array.isArray(params) ? axisTip(params, x, y) : itemTip(params);
}

export const tooltip = (
  axis: boolean,
  x = "x",
  y = "y",
): NonNullable<EChartsOption["tooltip"]> => ({
  className: "explore-tip",
  confine: true,
  trigger: axis ? "axis" : "item",
  axisPointer: { type: "line", snap: true },
  formatter: p => tipText(p, x, y),
});
