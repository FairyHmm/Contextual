import { SCRIPT_NAMES } from "../sim/utils/pointer-script.ts";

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
 * whole-BMP set (cacheable), `ascii` rolls only `A`-`Z` (no font fallback).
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

const isOf = <T extends string>(
  value: string | null,
  values: readonly T[],
): value is T =>
  value !== null && (values as readonly string[]).includes(value);

/** Throws a message that names the bad value and what was expected. */
function bad(name: string, value: string, expect: string): never {
  throw new Error(`bad ${name} "${value}"; expected ${expect}`);
}

/** A present integer param, or `fallback` when absent; throws when malformed. */
function intParam(
  raw: string | null,
  name: string,
  fallback: number,
  expect: string,
  ok: (n: number) => boolean,
): number {
  if (raw === null) return fallback;
  const n = Number(raw);
  if (!ok(n)) bad(name, raw, expect);
  return n;
}

/** A present enum param: the value if known, else throws; absent → fallback. */
function enumParam<T extends string>(
  raw: string | null,
  name: string,
  values: readonly T[],
  fallback: T,
): T {
  if (raw === null) return fallback;
  return isOf(raw, values) ? raw : bad(name, raw, values.join("|"));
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
  const freezeRaw = q.get("freeze");

  const n = intParam(
    q.get("n"),
    "n",
    LEVELS[0],
    "a positive integer",
    v => Number.isInteger(v) && v > 0,
  );
  const seed = intParam(q.get("seed"), "seed", DEFAULT_SEED, "an integer", v =>
    Number.isInteger(v),
  );
  // `freeze` absent → NaN → null (live); present must be a non-negative int.
  const freeze = intParam(
    freezeRaw,
    "freeze",
    Number.NaN,
    "a non-negative integer",
    v => Number.isInteger(v) && v >= 0,
  );

  const pointerRaw = q.get("pointer");
  let pointer = DEFAULT_POINTER;
  if (pointerRaw !== null && pointerRaw !== "") {
    const script = pointerRaw.startsWith("script:")
      ? pointerRaw.slice("script:".length)
      : null;
    const known =
      isOf(pointerRaw, POINTER_MODES) ||
      (script !== null && SCRIPT_NAMES.includes(script));
    if (!known) {
      bad(
        "pointer",
        pointerRaw,
        "none|attract|repel|mouse|mixed|script:<name>",
      );
    }
    pointer = pointerRaw;
  }

  // `pool` bounds the glyph set for the `glyphs` motions (absent → whole BMP).
  const pool = intParam(
    q.get("pool"),
    "pool",
    Number.NaN,
    "a positive integer",
    v => Number.isInteger(v) && v > 0,
  );

  return {
    variant: enumParam(q.get("variant"), "variant", VARIANTS, "2d"),
    n,
    seed,
    motion: enumParam(q.get("motion"), "motion", MOTIONS, "line"),
    pointer,
    color: enumParam(q.get("color"), "color", COLORS, "none"),
    glyph: enumParam(q.get("glyph"), "glyph", GLYPH_MODES, "none"),
    style: enumParam(q.get("style"), "style", STYLES, "circle"),
    hud: q.get("hud") === "1",
    pool: Number.isInteger(pool) ? pool : null,
    method: q.get("method"),
    freeze: Number.isInteger(freeze) && freeze >= 0 ? freeze : null,
  };
}
