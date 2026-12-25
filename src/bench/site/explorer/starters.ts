import type { ColumnDef } from "../../core/findings/definitions.ts";
import type { SegOption, SelectOption } from "./fields";

// Starter templates and pickers for the customization drawer.

export const DETECTOR_TEMPLATE = `// ctx.sessions: the loaded sessions; h: helpers (median, quantile, corr, frameCells, ...)
// Return suggestions: { kind, score (0..1.5), reason, spec } where spec is a ChartSpec.
const out = [];
for (const s of ctx.sessions) {
  for (const c of h.frameCells(s)) {
    const all = c.runs.flat();
    if (all.length < 100) continue;
    const r = h.median(all) / h.quantile(all, 0.05);
    if (r > 2) out.push({
      kind: "wide-spread",
      score: Math.min(1.5, r / 4),
      reason: c.name + " N=" + c.n + ": the median is x" + r.toFixed(1) + " the fastest 5%",
      spec: { sessions: [s.id], table: "frames", mark: "ridge", layout: "cartesian",
        encode: { x: "interval", color: "name" },
        steps: { keep: [{ col: "name", op: "=", value: c.name }, { col: "n", op: "=", value: String(c.n) }],
          group: "name", compare: "none" },
        logX: true, logY: false,
        focus: [{ col: "name", op: "=", value: c.name }, { col: "n", op: "=", value: String(c.n) }] },
    });
  }
}
return out;`;

export const PLOT_TEMPLATE = `// t: table, rows: row indices passing the filters, spec: the current chart, h: helpers
// Return { series: [{ name, points: [{x, y}], line }], xLabel, yLabel, logX, logY }
const x = h.numCol(t, spec.encode.x), y = h.numCol(t, spec.encode.y);
const points = rows.map(i => ({ x: x[i], y: y[i] })).filter(p => p.x > 0 && p.y > 0);
return { series: [{ name: "rows", points, line: false }], xLabel: spec.encode.x, yLabel: spec.encode.y, logX: true, logY: true };`;

export type CustomKind = "columns" | "detectors" | "plots";

export const CUSTOM_KINDS: readonly SegOption<CustomKind>[] = [
  {
    value: "columns",
    label: "Column",
    hint: "a JS expression over one row r, e.g. r.interval - r.js",
  },
  {
    value: "detectors",
    label: "Detector",
    hint: "a function body (ctx, h) returning suggestions for Find views",
  },
  {
    value: "plots",
    label: "Plot",
    hint: "a function body (t, rows, spec, h) returning series",
  },
];

export const CUSTOM_TEMPLATES: Record<CustomKind, string> = {
  columns: "r.interval - r.js",
  detectors: DETECTOR_TEMPLATE,
  plots: PLOT_TEMPLATE,
};

export const CUSTOM_TABLES: readonly SelectOption<ColumnDef["table"]>[] = [
  { value: "frames", label: "frames" },
  { value: "cells", label: "cells" },
];
