import { COST_FORMS } from "./forms-cost.ts";
import { FRAME_FORMS } from "./forms-frame.ts";
import { type ChartPreset, baseSpec } from "./preset.ts";
import type { ChartSpec } from "./spec.ts";

// The chart forms, in menu order. Each is its defaults over ChartSpec; its
// steps choose the data, its mark only draws it.

export const FORMS: readonly ChartPreset[] = [...FRAME_FORMS, ...COST_FORMS];

export const formOf = (id: string): ChartPreset | undefined =>
  FORMS.find(f => f.id === id);

/** A form's defaults as a complete spec, with overrides. */
export function specOf(
  id: string,
  sessions: readonly string[],
  patch: Partial<ChartSpec> = {},
): ChartSpec {
  const form = formOf(id);
  if (form === undefined) throw new Error(`unknown chart form ${id}`);
  return { ...baseSpec(form, sessions), ...patch };
}
