import type { Motion } from "../app/params";
import { boids } from "./boids";
import { clusters } from "./clusters";
import { line } from "./line";
import type { SimulationFactory } from "./utils/world";

/** Motion scenarios by name. */
export const IMPLEMENTATIONS: Record<Motion, SimulationFactory> = {
  line,
  clusters,
  boids,
};

/** The simulation factory for a motion name. */
export function resolveMotion(motion: Motion): SimulationFactory {
  return IMPLEMENTATIONS[motion];
}
