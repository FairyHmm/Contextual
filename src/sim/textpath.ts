import type { GlyphKind } from "./glyphs";
import { attachGlyph } from "./glyphs";
import type { SimulationFactory, SimOptions } from "./utils/world";
import { createWorld } from "./utils/world";

/**
 * Text on a path. There is no position rule: the renderers lay the glyphs on
 * the shared serpentine path themselves. The scene owns only the glyph payload
 * (`?glyph=` selects the profile, defaulting to the uncacheable whole BMP).
 */
export const textpath: SimulationFactory = (n, seed, options?: SimOptions) => {
  const world = createWorld(n, seed);
  const kind: GlyphKind =
    options?.glyph === undefined || options?.glyph === "none"
      ? "roll"
      : options.glyph;
  const roll = attachGlyph(world, seed, kind, options?.pool);
  return {
    world,
    step() {
      roll();
    },
  };
};
