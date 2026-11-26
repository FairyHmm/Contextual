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

/** Motion scenarios. */
export const MOTIONS = ["line", "clusters", "boids"] as const;
export type Motion = (typeof MOTIONS)[number];

/** Object-count levels. */
export const LEVELS = [100, 500, 1000, 2000, 5000] as const;

/** Colour modes; `speed` colours each object by speed. */
export const COLORS = ["none", "speed"] as const;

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
  /** Show the dev stats panel (live only); off by default. */
  hud: boolean;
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

  return {
    variant: enumParam(q.get("variant"), "variant", VARIANTS, "2d"),
    n,
    seed,
    motion: enumParam(q.get("motion"), "motion", MOTIONS, "line"),
    pointer,
    color: enumParam(q.get("color"), "color", COLORS, "none"),
    hud: q.get("hud") === "1",
    method: q.get("method"),
    freeze: Number.isInteger(freeze) && freeze >= 0 ? freeze : null,
  };
}
