import {
  type CodeDef,
  type CustomDefs,
  removeDef,
  replaceDef,
  str,
} from "../../core/findings/definitions.ts";
import { HELPERS, compileFn } from "../../core/findings/sandbox.ts";
import { type ChartPlan, type ChartSpec } from "../../core/findings/spec.ts";
import { isRecord } from "../../core/results/guard.ts";
import { columnLabel } from "../../core/results/labels.ts";
import type { Table } from "../../core/results/table.ts";
import type { Point } from "../../core/stats/math.ts";
import { planFromLines } from "./lines.ts";

// User plots: compiling a function body `(t, rows, spec, h) => { series, ... }`
// into the shared keyed plan. The helper set is the only surface user code
// may call.

type CustomPlot = (
  t: Table,
  rows: readonly number[],
  spec: ChartSpec,
) => ChartPlan;

const isPoint = (p: unknown): p is Point =>
  isRecord(p) && typeof p["x"] === "number" && typeof p["y"] === "number";

const lineOf = (s: Record<string, unknown>) => ({
  name: str(s["name"]) || "series",
  points: Array.isArray(s["points"]) ? s["points"].filter(isPoint) : [],
  line: s["line"] === true,
  step: s["step"] === true,
  fill: s["fill"] === true,
});

/** A plot from the user's function body `(t, rows, spec, h) => { series, ... }`. */
export function compilePlot(def: CodeDef): CustomPlot {
  const fn = compileFn(["t", "rows", "spec", "h"], def.code);
  return (t, rows, spec) => {
    const out = fn(t, rows, spec, HELPERS);
    if (!isRecord(out) || !Array.isArray(out["series"]))
      throw new Error(
        "a plot must return { series: [{ name, points, line }] }",
      );
    const lines = out["series"].filter(isRecord).map(lineOf);
    const xLabel = str(out["xLabel"]);
    const yLabel = str(out["yLabel"]);
    return planFromLines(
      spec,
      t.n,
      lines,
      {
        xLabel: xLabel === "" ? columnLabel(spec.encode.x ?? "") : xLabel,
        yLabel:
          yLabel === ""
            ? columnLabel(
                typeof spec.encode.y === "string"
                  ? spec.encode.y
                  : (spec.encode.y?.[0] ?? ""),
              )
            : yLabel,
        logX: out["logX"] === true,
        logY: out["logY"] === true,
      },
      rows.length,
    );
  };
}

/** Adds or replaces a plot definition after compiling its body. */
export function savePlot(
  defs: CustomDefs,
  id: string,
  code: string,
): CustomDefs {
  const def: CodeDef = { id, title: id, code };
  compilePlot(def);
  return { ...defs, plots: replaceDef(defs.plots, def) };
}

export function removePlot(defs: CustomDefs, id: string): CustomDefs {
  return { ...defs, plots: removeDef(defs.plots, id) };
}
