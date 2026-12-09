import { mulberry32 } from "./utils/rng";
import type { Orbit, SimulationFactory } from "./utils/world";
import { createWorld } from "./utils/world";

const TAU = Math.PI * 2;

/** Keyframes baked per orbit period (WAAPI and SMIL). */
export const ORBIT_KEYFRAMES = 16;

/** Seconds for one orbit of object `i`. */
export const orbitPeriod = (orbit: Orbit, i: number): number =>
  TAU / orbit.w[i];

/** Position of object `i` at time `t`, from the orbit field. */
export function orbitPoint(
  orbit: Orbit,
  i: number,
  t: number,
): { x: number; y: number } {
  const a = orbit.w[i] * t + orbit.phase[i];
  return {
    x: orbit.baseX[i] + orbit.r[i] * Math.cos(a),
    y: orbit.baseY[i] + orbit.r[i] * Math.sin(a),
  };
}

/**
 * Deterministic circular orbits: each object circles a base point at its own
 * radius, speed and phase. The motion is a pure function of time, so the same
 * path can be drawn per frame (Canvas/GPU) or baked into WAAPI keyframes (DOM)
 * — the compositor then animates it with no per-frame JS.
 */
export const orbit: SimulationFactory = (n, seed) => {
  const world = createWorld(n, seed);
  const next = mulberry32(seed ^ 0x9e3779b9);
  const baseX = new Float64Array(n);
  const baseY = new Float64Array(n);
  const r = new Float64Array(n);
  const w = new Float64Array(n);
  const phase = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    baseX[i] = world.x[i];
    baseY[i] = world.y[i];
    r[i] = 20 + next() * 60;
    w[i] = 0.5 + next() * 1.5;
    phase[i] = next() * TAU;
  }
  world.orbit = { baseX, baseY, r, w, phase };
  const { x, y } = world;
  let time = 0;
  return {
    world,
    step(dt) {
      time += dt;
      for (let i = 0; i < n; i++) {
        const a = w[i] * time + phase[i];
        x[i] = baseX[i] + r[i] * Math.cos(a);
        y[i] = baseY[i] + r[i] * Math.sin(a);
      }
    },
  };
};
