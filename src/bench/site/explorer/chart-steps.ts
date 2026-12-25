import { marksForShape, shapeOf } from "../../core/findings/marks.ts";
import type { ChartSpec, ChartSteps } from "../../core/findings/spec.ts";
import type { Stat } from "../../core/stats/stats.ts";
import type { Explorer } from "./context";

// Data-step edits made from the chart controls: grouping, summarising and
// comparison. When a step changes the data shape, keep the mark compatible.

const withShape = (spec: ChartSpec): Partial<ChartSpec> => {
  const kinds = marksForShape(shapeOf(spec));
  if (kinds.some(d => d.kind === spec.mark)) return {};
  const def = kinds.find(d => d.layout === spec.layout) ?? kinds[0];
  return def === undefined ? {} : { mark: def.kind, layout: def.layout };
};

const without = (steps: ChartSteps, key: "summarise" | "group"): ChartSteps => {
  const { [key]: _drop, ...rest } = steps;
  void _drop;
  return rest;
};

export const setGroup = (
  app: Explorer,
  view: ChartSpec,
  value: string,
): void => {
  const rest = without(view.steps, "group");
  const steps = value === "" ? rest : { ...rest, group: value };
  app.updateView({ steps, ...withShape({ ...view, steps }) });
};

export const toggleSummarise = (app: Explorer, view: ChartSpec): void => {
  if (view.steps.summarise !== undefined) {
    const steps = without(view.steps, "summarise");
    app.updateView({ steps, ...withShape({ ...view, steps }) });
    return;
  }
  const y = view.encode.y;
  const measure = typeof y === "string" ? y : (y ?? []).filter(v => v !== "");
  const rest = without(view.steps, "group");
  const steps: ChartSteps = {
    ...rest,
    summarise: {
      measure: measure.length === 0 ? (view.encode.x ?? "") : measure,
      stat: view.agg,
    },
  };
  app.updateView({ steps, ...withShape({ ...view, steps }) });
};

export const setCompare = (
  app: Explorer,
  view: ChartSpec,
  compare: ChartSteps["compare"],
  baseline = "",
): void => {
  app.updateView({ steps: { ...view.steps, compare, baseline } });
};

export const setStat = (app: Explorer, view: ChartSpec, stat: Stat): void => {
  const current = view.steps.summarise;
  if (current === undefined) return;
  app.updateView({
    steps: { ...view.steps, summarise: { ...current, stat } },
  });
};
