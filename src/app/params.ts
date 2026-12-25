import { SCRIPT_NAMES } from "../sim/utils/pointer-script.ts";
import { bad, enumParam, intParam, isOf } from "./parse.ts";

export const VARIANTS = [
  "2d",
  "webgl",
  "webgl2",
  "webgpu",
  "bitmaprenderer",
  "html",
  "svg-many",
  "svg-path",
] as const;
export type Variant = (typeof VARIANTS)[number];

/** Motion scenarios. `textpath` is its own scene; the rest are position rules. */
export const MOTIONS = [
  "line",
  "clusters",
  "boids",
  "orbit",
  "textpath",
] as const;
export type Motion = (typeof MOTIONS)[number];

/** Object-count levels. */
export const LEVELS = [100, 500, 1000, 2000, 5000] as const;

/** Colour modes; `speed` colours each object by speed. */
export const COLORS = ["none", "speed"] as const;

/**
 * Glyph payload attached to a position motion (or implicitly to `textpath`):
 * `roll` re-rolls the whole BMP each frame (uncacheable), `static` keeps one
 * whole-BMP set (cacheable), `ascii` rolls only `A`–`Z` (no font fallback).
 */
export const GLYPH_MODES = ["none", "roll", "static", "ascii"] as const;
export type GlyphMode = (typeof GLYPH_MODES)[number];

/**
 * Draw styles. `layer` applies one filter over the composited group (the
 * realistic decoration, not a per-shape effect); `glow-layer` is the same with
 * a drop-shadow instead of a blur.
 */
export const STYLES = ["circle", "layer", "glow-layer"] as const;
export type Style = (typeof STYLES)[number];

export const DEFAULT_SEED = 1;

/** Pointer modes; `script:<name>` selects a named Bézier path. */
export const DEFAULT_POINTER = "none";

/** The fixed pointer modes; `script:<name>` is validated against SCRIPT_NAMES. */
export const POINTER_MODES = [
  "none",
  "attract",
  "repel",
  "mouse",
  "mixed",
] as const;

/** Query parameter names of the app/stage URL. */
export const PARAM_KEYS = {
  variant: "variant",
  method: "method",
  n: "n",
  seed: "seed",
  freeze: "freeze",
  motion: "motion",
  pointer: "pointer",
  color: "color",
  glyph: "glyph",
  style: "style",
  hud: "hud",
  pool: "pool",
} as const;

export interface RunParams {
  variant: Variant;
  n: number;
  seed: number;
  /** Motion scenario; straight lines by default. */
  motion: Motion;
  /** Pointer mode for pointer-driven motions (`none` default). */
  pointer: string;
  /** Colour mode (`none` default); `speed` colours each object by speed. */
  color: string;
  /** Glyph payload for the text methods (`none` default). */
  glyph: GlyphMode;
  /** Draw style (`circle` default); `text` draws a glyph per object. */
  style: Style;
  /** Show the dev stats panel (live only); off by default. */
  hud: boolean;
  /** Glyph-set size for the `glyphs` motions; null = whole BMP. */
  pool: number | null;
  /** Implementation method within the variant; null = the variant's default. */
  method: string | null;
  /** Advance this many fixed steps, draw once, stop. null = run live. */
  freeze: number | null;
}

/** Defaults shared by URL parsing and callers that only need the baseline. */
export const RUN_DEFAULTS = {
  variant: "2d",
  n: LEVELS[0],
  seed: DEFAULT_SEED,
  motion: "line",
  pointer: DEFAULT_POINTER,
  color: "none",
  glyph: "none",
  style: "circle",
} as const satisfies Partial<RunParams>;

type EnumField = "variant" | "motion" | "color" | "glyph" | "style";

function enumsOf(q: URLSearchParams): Pick<RunParams, EnumField> {
  const read = <T extends string>(
    field: EnumField,
    values: readonly T[],
    fallback: T,
  ): T => {
    const key = PARAM_KEYS[field];
    return enumParam(q.get(key), key, values, fallback);
  };
  return {
    variant: read("variant", VARIANTS, RUN_DEFAULTS.variant),
    motion: read("motion", MOTIONS, RUN_DEFAULTS.motion),
    color: read("color", COLORS, RUN_DEFAULTS.color),
    glyph: read("glyph", GLYPH_MODES, RUN_DEFAULTS.glyph),
    style: read("style", STYLES, RUN_DEFAULTS.style),
  };
}

type IntField = "n" | "seed" | "freeze" | "pool";
type IntRule = readonly [
  fallback: number,
  expect: string,
  ok: (n: number) => boolean,
];

const positiveInt = (v: number): boolean => Number.isInteger(v) && v > 0;
const nonNegInt = (v: number): boolean => Number.isInteger(v) && v >= 0;

const INT_RULES = {
  n: [RUN_DEFAULTS.n, "a positive integer", positiveInt],
  seed: [RUN_DEFAULTS.seed, "an integer", Number.isInteger],
  freeze: [Number.NaN, "a non-negative integer", nonNegInt],
  pool: [Number.NaN, "a positive integer", positiveInt],
} as const satisfies Record<IntField, IntRule>;

function intOf(q: URLSearchParams, field: IntField): number {
  const [fallback, expect, ok] = INT_RULES[field];
  const key = PARAM_KEYS[field];
  return intParam(q.get(key), key, fallback, expect, ok);
}

function pointerOf(q: URLSearchParams): string {
  const raw = q.get(PARAM_KEYS.pointer);
  if (raw === null || raw === "") return RUN_DEFAULTS.pointer;
  const script = raw.startsWith("script:") ? raw.slice("script:".length) : null;
  const known =
    isOf(raw, POINTER_MODES) ||
    (script !== null && SCRIPT_NAMES.includes(script));
  if (!known) {
    bad(
      PARAM_KEYS.pointer,
      raw,
      "none|attract|repel|mouse|mixed|script:<name>",
    );
  }
  return raw;
}

/**
 * Parses URL search params into run parameters.
 *
 * An absent param falls back to its default. A _present but unknown_ value
 * (`variant=svg`, `motion=nope`, an unknown pointer or colour) is a typo and
 * throws; so does a malformed number (`n=abc`, `freeze=-1`).
 */
export function parseParams(search: string): RunParams {
  const q = new URLSearchParams(search);
  const freeze = intOf(q, "freeze");
  const pool = intOf(q, "pool");
  return {
    ...enumsOf(q),
    n: intOf(q, "n"),
    seed: intOf(q, "seed"),
    pointer: pointerOf(q),
    hud: q.get(PARAM_KEYS.hud) === "1",
    pool: Number.isInteger(pool) ? pool : null,
    method: q.get(PARAM_KEYS.method),
    freeze: Number.isInteger(freeze) && freeze >= 0 ? freeze : null,
  };
}
