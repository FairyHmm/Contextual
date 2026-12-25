import { columnLabel, familyOf } from "../../core/results/labels.ts";
import { textCol } from "../../core/results/table.ts";
import { groupBy } from "../../core/stats/group.ts";
import { eq } from "../../core/stats/query.ts";
import type { Env, ModeResult } from "./env.ts";
import { ch, makeSeries, mark } from "./marks.ts";

// Flow shapes: from -> to weights. The two keys come from encode.source and
// encode.target; the weight is how many groups pick each target.

export function flowMode(e: Env): ModeResult {
  const rows = e.rowList;
  const srcCol = e.spec.encode.source ?? "";
  const tgtCol = e.spec.encode.target ?? "";
  const source = textCol(e.t, srcCol);
  const target = textCol(e.t, tgtCol);
  const counts = new Map<
    string,
    {
      source: string;
      target: string;
      value: number;
      focus: boolean;
      rows: number[];
    }
  >();
  for (const [, a] of groupBy(rows, r => `${source[r.i] ?? r.s}|${r.n}`)) {
    const best = [...a].sort((x, y) => x.v(e.yCol) - y.v(e.yCol))[0];
    if (best === undefined) continue;
    const from = source[best.i] ?? best.s;
    const to = target[best.i] ?? familyOf(best.m);
    if (from === "" || to === "") continue;
    const key = `${from}|${to}`;
    const hit = counts.get(key) ?? {
      source: from,
      target: to,
      value: 0,
      focus: false,
      rows: [],
    };
    hit.value++;
    hit.focus ||= a.some(r => e.focus.has(r.i));
    hit.rows.push(...a.map(r => r.i));
    counts.set(key, hit);
  }
  const ids = textCol(e.t, "id");
  const marks = [...counts].map(([key, v]) => {
    const rowIds = v.rows.map(i => ids[i] ?? "").filter(s => s !== "");
    const filters = [
      ...(srcCol === "" ? [] : [eq(srcCol, v.source)]),
      ...(tgtCol === "" ? [eq("family", v.target)] : [eq(tgtCol, v.target)]),
    ];
    return mark(key, "flow", v.focus, {
      value: v.value,
      channels: {
        source: ch(v.source, v.source),
        target: ch(v.target, v.target),
        value: ch(v.value, `${v.value} cells`),
      },
      ...(rowIds.length === 0
        ? { filters }
        : {
            filters: [
              { col: "id", op: "in" as const, value: rowIds.join(",") },
            ],
          }),
    });
  });
  return {
    series: [makeSeries("flow", "fastest family", "link", marks)],
    xLabel: columnLabel(srcCol),
    yLabel: columnLabel(tgtCol),
    logX: false,
    logY: false,
  };
}
