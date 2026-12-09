import type { Motion } from "../app/params";
import { boids } from "./boids";
import { clusters } from "./clusters";
import { withGlyph } from "./glyphs";
import { line } from "./line";
import { orbit } from "./orbit";
import { textpath } from "./textpath";
import type { SimulationFactory } from "./utils/world";

/** Position motions, plus `textpath` (its own scene). */
export const IMPLEMENTATIONS: Record<Motion, SimulationFactory> = {
  line,
  clusters,
  boids,
  orbit,
  textpath,
};

/**
 * The simulation factory for a motion name. A position motion can also carry a
 * `glyph` payload (`?glyph=roll|static|ascii`); `textpath` always supplies its
 * own payload.
 */
export function resolveMotion(motion: Motion): SimulationFactory {
  const base = IMPLEMENTATIONS[motion];
  if (motion === "textpath") return base;
  return (n, seed, options) => {
    const glyph = options?.glyph;
    return glyph === undefined || glyph === "none"
      ? base(n, seed, options)
      : withGlyph(base, glyph)(n, seed, options);
  };
}
