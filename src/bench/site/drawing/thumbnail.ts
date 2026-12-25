import { type ECharts, type EChartsOption, init } from "echarts";

// One hidden chart instance turns a card's preview option into a cached image.

let host: HTMLDivElement | null = null;
let chart: ECharts | null = null;
const cache = new Map<string, string>();

function previewChart(): ECharts {
  if (chart !== null) return chart;
  host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-9999px;top:0;width:230px;height:110px;visibility:hidden";
  document.body.append(host);
  chart = init(host);
  return chart;
}

export function thumbOf(option: EChartsOption): string {
  const c = previewChart();
  c.setOption(option, { notMerge: true });
  return c.getDataURL({
    type: "png",
    pixelRatio: 1,
    backgroundColor: "transparent",
  });
}

export const hasThumb = (key: string): boolean => cache.has(key);
export const thumbImage = (key: string): string | undefined => cache.get(key);
export function thumbFor(key: string, option: EChartsOption): string {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const data = thumbOf(option);
  cache.set(key, data);
  return data;
}
