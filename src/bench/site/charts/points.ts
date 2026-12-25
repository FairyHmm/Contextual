import type { ChannelValue, PlanSeries } from "../../core/findings/spec.ts";
import { at, isNumeric, numCol, textCol } from "../../core/results/table.ts";
import { eq, sortedKeys } from "../../core/stats/query.ts";
import { histogram, sampleRows } from "../../core/stats/stats.ts";
import type { Env, ModeResult } from "./env.ts";
import { groupColOf } from "./env.ts";
import { cv, makeSeries, mark } from "./marks.ts";

// Raw observation marks and histograms. The same raw rows are produced for
// every observation mark (points, lines, filled lines); marks never aggregate,
// sample or jitter differently from one another.

function groupChannel(
  e: Env,
  i: number,
  name: string,
): Record<string, ChannelValue> {
  const col = groupColOf(e.spec, e.t);
  if (col === "") return {};
  const value = i < 0 ? name : (textCol(e.t, col)[i] ?? "");
  return { group: cv(col === "series" ? "name" : col, value) };
}

function sizeShape(e: Env, i: number): Record<string, ChannelValue> {
  const out: Record<string, ChannelValue> = {};
  const { size, shape } = e.spec.encode;
  if (size !== undefined && size !== "")
    out["size"] = cv(size, numCol(e.t, size)[i] ?? Number.NaN);
  if (shape !== undefined && shape !== "")
    out["shape"] = cv(shape, textCol(e.t, shape)[i] ?? "");
  return out;
}

export function observationsMode(e: Env): ModeResult {
  const ySrc = e.t.cols[e.yCol];
  const yIsCat = e.yCol !== "" && ySrc !== undefined && !isNumeric(ySrc);
  const yText = yIsCat ? textCol(e.t, e.yCol) : [];
  const yLabels = yIsCat
    ? sortedKeys([...new Set(e.rowList.map(r => yText[r.i] ?? ""))])
    : null;
  const yIndex = new Map((yLabels ?? []).map((l, i) => [l, i]));
  const ids = textCol(e.t, "id");
  const xText = e.cat === null ? [] : textCol(e.t, e.xCol);
  const shadeCol = e.spec.encode.shade ?? "";
  const shadeSrc = shadeCol === "" ? [] : (e.t.cols[shadeCol] ?? []);
  const shadeAt = (i: number): string | number => {
    const v = shadeSrc[i];
    return typeof v === "number" ? v : (v ?? "");
  };
  const series = e.groups.map(([name, idx]) => {
    const marks = sampleRows(idx.filter(e.ok), e.per, e.rnd)
      .map(i => {
        const label = xText[i] ?? "";
        const x: number =
          e.cat === null ? at(e.X, i) : (e.catAt.get(label) ?? 0);
        const yRaw: string | number = yIsCat ? (yText[i] ?? "") : at(e.Y, i);
        const y: number = yIsCat
          ? (yIndex.get(String(yRaw)) ?? 0)
          : Number(yRaw);
        const id = ids[i] ?? `row-${i}`;
        const shade = shadeCol === "" ? undefined : shadeAt(i);
        const channels = {
          x: cv(e.xCol, e.cat === null ? x : label),
          y: cv(e.yCol, yIsCat ? yRaw : y),
          ...groupChannel(e, i, name),
          ...sizeShape(e, i),
          ...(shade === undefined ? {} : { shade: cv(shadeCol, shade) }),
        };
        return mark(id, name, e.focus.has(i), {
          x,
          y,
          ...(shade === undefined ? {} : { colorKey: String(shade) }),
          channels,
          filters: [eq("id", id)],
        });
      })
      .sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    return makeSeries(
      name,
      name,
      e.spec.mark,
      marks,
      e.spec.mark === "area" ? { fill: true } : {},
    );
  });
  return { series, ...(yLabels === null ? {} : { yTicks: yLabels }) };
}

function histSeries(e: Env, name: string, idx: readonly number[]): PlanSeries {
  const values = idx.map(i => at(e.X, i));
  const pts = histogram(values, e.spec.bins, e.spec.logX);
  const focus = idx.some(i => e.focus.has(i));
  const col = groupColOf(e.spec, e.t);
  const filters = col === "" ? undefined : [eq(col, name)];
  const marks = pts.map(p =>
    mark(`${name}|${p.x}`, name, focus, {
      x: p.x,
      y: p.y,
      channels: {
        x: cv(e.xCol, p.x),
        y: cv("share", p.y),
        ...groupChannel(e, -1, name),
      },
      ...(filters === undefined ? {} : { filters }),
    }),
  );
  return makeSeries(name, name, e.spec.mark, marks, { fill: true });
}

export function histMode(e: Env): ModeResult {
  return {
    series: e.groups.map(([name, idx]) => histSeries(e, name, idx)),
    yLabel: "share of rows in group",
  };
}
