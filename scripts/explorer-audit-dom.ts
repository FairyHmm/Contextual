import type { ECharts } from "echarts";

import type { ChartMark, ChartSpec } from "../src/bench/core/findings/spec.ts";
import { isRecord } from "../src/bench/core/results/guard.ts";
import type { Explorer } from "../src/bench/site/explorer/context.ts";

declare global {
  interface Window {
    __explore?: Explorer;
    __exploreCharts?: Map<string, ECharts>;
    __explorerCheck?: Promise<string[]>;
  }
}

export interface Card {
  key: string;
  kind: string;
  detector: boolean;
  spec: ChartSpec;
  title: string;
  shapes: string[];
  layout: string;
  slots: { key: string; label: string }[];
}
export type Check = (ok: boolean, msg: string, rule?: string) => void;
export type Fail = (rule: string, card: Card, msg: string) => void;

export interface CardCtx {
  card: Card;
  check: Check;
  app: Explorer;
  chart: ECharts;
  stage: HTMLElement;
  option: Record<string, unknown>;
  marks: readonly ChartMark[];
  opts: readonly string[];
}

export const rec = isRecord;

export const arr = (v: unknown): Record<string, unknown>[] =>
  (Array.isArray(v) ? v : v === undefined ? [] : [v]).filter(rec);

export const wait = (ms: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, ms));

export const chartOf = (): ECharts | undefined => {
  const node = document.querySelector<HTMLElement>(".stage .chart");
  const id = node?.dataset.echartsInstance;
  return id === undefined ? undefined : window.__exploreCharts?.get(id);
};

export const seriesOf = (chart: ECharts): Record<string, unknown>[] => {
  const option: unknown = chart.getOption();
  return rec(option) ? arr(option["series"]) : [];
};

export const idsOf = (chart: ECharts): string =>
  JSON.stringify(
    seriesOf(chart).map(s => {
      const data = Array.isArray(s["data"]) ? s["data"] : [];
      return {
        id: s["id"],
        data: data.map(d => (rec(d) ? d["id"] : null)),
      };
    }),
  );

export const fire = (
  chart: ECharts,
  type: string,
  x: number,
  y: number,
): void => {
  const box = chart.getDom().getBoundingClientRect();
  const target = chart.getDom().querySelector("canvas") ?? chart.getDom();
  target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      clientX: box.left + x,
      clientY: box.top + y,
      button: 0,
      buttons: 1,
    }),
  );
};

export const hasTransform = (
  v: unknown,
): v is { getComputedTransform: () => number[] } =>
  rec(v) && typeof v["getComputedTransform"] === "function";

export const transformOf = (v: unknown): number[] =>
  hasTransform(v) ? v.getComputedTransform() : [1, 0, 0, 1, 0, 0];

export const axisPoints = (
  chart: ECharts,
): { x: number; y: number; text: string }[] => {
  const pts: { x: number; y: number; text: string }[] = [];
  for (const el of chart.getZr().storage.getDisplayList(true)) {
    const style: unknown = el.style;
    if (
      !rec(style) ||
      typeof style["text"] !== "string" ||
      !style["text"].endsWith("▾")
    )
      continue;
    const b = el.getBoundingRect();
    const tr = transformOf(el);
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    pts.push({
      x: tr[0] * x + tr[2] * y + tr[4],
      y: tr[1] * x + tr[3] * y + tr[5],
      text: style["text"],
    });
  }
  return pts;
};

export const tipOk = (tip: string): boolean =>
  tip !== "" && tip.split("\n").length >= 2 && !/undefined|\[object/.test(tip);
