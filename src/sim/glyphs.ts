import type { GlyphMode } from "../app/params";
import { mulberry32 } from "./utils/rng";
import type { SimulationFactory, SimOptions, World } from "./utils/world";

// A glyph payload is orthogonal to the position motion: `?glyph=roll|static|
// ascii` attaches a per-object codepoint to any field (`line`, `clusters`,
// `boids`, `orbit`). The two knobs isolate _why_ a text backend is fast or
// slow:
//
// - `roll`: re-roll every glyph each frame (uncacheable) vs pick once
//   (cacheable).
// - `bmp`: pick from the whole BMP (0x20-0xD7FF, ~55k codepoints → heavy font
//   fallback) vs ASCII `A`-`Z` (single font, no fallback).
//
// `options.pool` overrides the set size: glyphs are drawn from `[BASE,
// BASE+pool)` (clamped to the BMP), so a sweep of `pool` maps the
// cache-capacity crossover.

/** A glyph set that is not `none`. */
export type GlyphKind = Exclude<GlyphMode, "none">;

/** The two isolation knobs each named profile maps to. */
const PROFILE: Record<GlyphKind, { roll: boolean; bmp: boolean }> = {
  roll: { roll: true, bmp: true },
  static: { roll: false, bmp: true },
  ascii: { roll: true, bmp: false },
};

/** First codepoint of a bounded pool; 'A'. */
const BASE = 0x41;
/** Last BMP codepoint we use (before surrogates). */
const BMP_END = 0xd7ff;

/**
 * Attaches a per-object glyph payload to `world` and returns the per-frame roll
 * (a no-op for `static`). `pool` bounds the set to `[BASE, BASE+pool)` (clamped
 * to the BMP); otherwise the profile chooses the whole BMP vs the 26 ASCII
 * letters.
 */
export function attachGlyph(
  world: World,
  seed: number,
  kind: GlyphKind,
  pool?: number,
): () => void {
  const { roll, bmp } = PROFILE[kind];
  const next = mulberry32(seed ^ 0xabcdef);
  const code = new Int32Array(world.n);
  world.glyph = { code };
  const span =
    pool !== undefined
      ? Math.min(pool, BMP_END - BASE + 1)
      : bmp
        ? BMP_END - 0x20 + 1
        : 26;
  const base = pool !== undefined ? BASE : bmp ? 0x20 : BASE;
  const pick = () => base + ((next() * span) | 0);
  for (let i = 0; i < world.n; i++) code[i] = pick();
  if (!roll) return () => {};
  return () => {
    for (let i = 0; i < world.n; i++) code[i] = pick();
  };
}

/**
 * Wraps a position motion so it also carries a glyph payload: attach the
 * codepoints once, then re-roll them after each step (`static` never rolls).
 */
export function withGlyph(
  base: SimulationFactory,
  kind: GlyphKind,
): SimulationFactory {
  return (n, seed, options?: SimOptions) => {
    const sim = base(n, seed, options);
    const roll = attachGlyph(sim.world, seed, kind, options?.pool);
    return {
      world: sim.world,
      step(dt) {
        sim.step(dt);
        roll();
      },
    };
  };
}
