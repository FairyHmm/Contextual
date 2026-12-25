import {
  COLORS,
  GLYPH_MODES,
  POINTER_MODES,
  RUN_DEFAULTS,
  STYLES,
} from "../../../app/params";

// The runner's scene conditions as choices instead of a typed query string.
// Each control maps to one URL param of the app; only values that differ from
// the app's default are written, so the query stays short and the existing
// gating (core/methods/gating.ts) sees exactly what the stage will see.

export interface Conditions {
  color: string;
  glyph: string;
  style: string;
  pointer: string;
  /** Glyph-set size; "" = the whole BMP. */
  pool: string;
}

export const DEFAULT_CONDITIONS: Conditions = {
  color: RUN_DEFAULTS.color,
  glyph: RUN_DEFAULTS.glyph,
  style: RUN_DEFAULTS.style,
  pointer: RUN_DEFAULTS.pointer,
  pool: "",
};

export interface ConditionChoice {
  readonly key: keyof Conditions;
  readonly label: string;
  /** [value, label] pairs; the first is the default. */
  readonly options: readonly (readonly [string, string])[];
}

const same = (values: readonly string[]): [string, string][] =>
  values.map(v => [v, v]);

export const CONDITION_CHOICES: readonly ConditionChoice[] = [
  { key: "color", label: "Colour", options: same(COLORS) },
  { key: "glyph", label: "Glyphs", options: same(GLYPH_MODES) },
  { key: "style", label: "Style", options: same(STYLES) },
  { key: "pointer", label: "Pointer", options: same(POINTER_MODES) },
  {
    key: "pool",
    label: "Glyph pool",
    options: [
      ["", "whole BMP"],
      ["4096", "4096"],
      ["21000", "21000"],
    ],
  },
];

/**
 * The URL query for the chosen conditions. `extra` (typed params for anything
 * the controls do not cover) is applied last, so it wins on a clash.
 */
export function conditionsQuery(c: Conditions, extra: string): string {
  const out = new URLSearchParams();
  for (const choice of CONDITION_CHOICES) {
    const value = c[choice.key];
    if (value !== DEFAULT_CONDITIONS[choice.key]) out.set(choice.key, value);
  }
  for (const [k, v] of new URLSearchParams(extra)) out.set(k, v);
  return out.toString();
}
