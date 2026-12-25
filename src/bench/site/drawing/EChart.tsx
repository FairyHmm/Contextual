import { type ECharts, type EChartsOption, init } from "echarts";
import { useEffect, useRef } from "preact/hooks";

import { isRecord } from "../../core/results/guard.ts";

// One ECharts instance for as long as the panel is mounted: replacing the
// option on a live chart is what animates one view into the next. The reader's
// legend choices are kept here and written back into every new option.

interface Pos {
  readonly x: number;
  readonly y: number;
}

interface EChartProps {
  height: number;
  onAxis?: (key: "x" | "y", pos?: Pos) => void;
  onMark?: (id: string) => void;
  option: EChartsOption | null;
}

type Selected = Record<string, boolean>;

const charts = new Map<string, ECharts>();
Reflect.set(window, "__exploreCharts", charts);

const selectedOf = (raw: unknown): Selected | null => {
  if (!isRecord(raw)) return null;
  const out: Selected = {};
  for (const [name, on] of Object.entries(raw))
    if (typeof on === "boolean") out[name] = on;
  return out;
};

const withSelected = (
  option: EChartsOption,
  selected: Selected,
): EChartsOption => {
  const { legend } = option;
  if (legend === undefined || Object.keys(selected).length === 0) return option;
  if (Array.isArray(legend))
    return {
      ...option,
      legend: legend.map(item => ({
        ...item,
        selected: { ...item.selected, ...selected },
      })),
    };
  return {
    ...option,
    legend: { ...legend, selected: { ...legend.selected, ...selected } },
  };
};

function clickPos(
  raw: Record<string, unknown>,
  node: HTMLElement,
): Pos | undefined {
  const ev = isRecord(raw["event"]) ? raw["event"] : raw;
  const stage = node.closest(".stage")?.getBoundingClientRect();
  const cx = typeof ev["clientX"] === "number" ? ev["clientX"] : undefined;
  const cy = typeof ev["clientY"] === "number" ? ev["clientY"] : undefined;
  if (stage !== undefined && cx !== undefined && cy !== undefined)
    return { x: cx - stage.left, y: cy - stage.top };
  const ox = typeof ev["offsetX"] === "number" ? ev["offsetX"] : undefined;
  const oy = typeof ev["offsetY"] === "number" ? ev["offsetY"] : undefined;
  if (ox === undefined || oy === undefined) return undefined;
  return { x: ox + node.offsetLeft, y: oy + node.offsetTop };
}

const solo = (name: string, map: Selected): Selected => {
  const out: Selected = {};
  for (const key of Object.keys(map)) out[key] = key === name;
  return out;
};

export function EChart(props: EChartProps) {
  const el = useRef<HTMLDivElement>(null);
  const axisRef = useRef(props.onAxis);
  axisRef.current = props.onAxis;
  const markRef = useRef(props.onMark);
  markRef.current = props.onMark;
  const chart = useRef<ECharts | null>(null);
  const chosen = useRef<Selected>({});
  const lastClick = useRef<{ name: string; at: number } | null>(null);
  useEffect(() => {
    if (el.current === null) return undefined;
    const node = el.current;
    const made = init(node);
    node.dataset["echartsInstance"] = made.id;
    chart.current = made;
    charts.set(made.id, made);
    const onLegend = (raw: unknown): void => {
      if (!isRecord(raw)) return;
      const name = raw["name"];
      const map = selectedOf(raw["selected"]);
      if (typeof name !== "string" || map === null) return;
      const now = Date.now();
      const prev = lastClick.current;
      const double = prev !== null && prev.name === name && now - prev.at < 400;
      lastClick.current = double ? null : { name, at: now };
      if (!double) {
        chosen.current = map;
        return;
      }
      const only = solo(name, map);
      chosen.current = only;
      made.setOption({ legend: { selected: only } });
    };
    const onClick = (e: unknown): void => {
      if (!isRecord(e)) return;
      if (e["targetType"] === "axisName") {
        axisRef.current?.(
          e["componentType"] === "yAxis" ? "y" : "x",
          clickPos(e, node),
        );
        return;
      }
      const data = isRecord(e["data"]) ? e["data"] : null;
      const id = data?.["id"];
      if (typeof id === "string") markRef.current?.(id);
    };
    made.on("legendselectchanged", onLegend);
    made.on("click", onClick);
    const watch = new ResizeObserver(() => {
      made.resize();
    });
    watch.observe(node);
    return () => {
      watch.disconnect();
      charts.delete(made.id);
      made.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    if (props.option !== null) {
      // same-id series are updated in place, so marks glide instead of redrawing;
      // parts the next chart lacks are emptied rather than left behind
      chart.current?.setOption(
        {
          xAxis: [],
          yAxis: [],
          title: [],
          radar: [],
          visualMap: [],
          ...withSelected(props.option, chosen.current),
        },
        {
          replaceMerge: [
            "series",
            "xAxis",
            "yAxis",
            "grid",
            "title",
            "legend",
            "radar",
            "visualMap",
          ],
        },
      );
    }
  }, [props.option]);
  return <div ref={el} class="chart" style={{ height: `${props.height}px` }} />;
}
