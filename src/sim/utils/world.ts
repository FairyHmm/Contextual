import type { GlyphMode } from "../../app/params.ts";
import { mulberry32 } from "./rng.ts";

/** Stage size in CSS px. */
export const STAGE = {
  WIDTH: 1280,
  HEIGHT: 720,
};

/** Speed range in px/s. */
export const SPEED = {
  MIN: 40,
  MAX: 120,
};

/** The scripted pointer's influence, shared by the sim and the renderers. */
export interface PointerState {
  /** Pointer position in stage px. */
  x: number;
  y: number;
  /** Influence radius, px: inside is steered, outside is dimmed. */
  r: number;
  /** Attract (true) or repel (false) inside the radius. */
  attract: boolean;
  /** Whether the pointer is present at all (`pointer=none` → false). */
  active: boolean;
}

/** Per-object circular-orbit parameters, shared by the sim and the WAAPI baker. */
export interface Orbit {
  baseX: Float64Array;
  baseY: Float64Array;
  /** Orbit radius, px. */
  r: Float64Array;
  /** Angular speed, rad/s. */
  w: Float64Array;
  /** Start phase, rad. */
  phase: Float64Array;
}

/** Object state as parallel arrays; one index per object. */
export interface World {
  n: number;
  width: number;
  height: number;
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
  /** Set by pointer-driven motions (boids); renderers read it for the overlay. */
  pointer?: PointerState;
  /** Per-object orbit parameters, set by the `orbit` motion (WAAPI bakes these). */
  orbit?: Orbit;
  /** Per-object glyph codepoint, set by the `glyphs` motion (uncachable text). */
  glyph?: { code: Int32Array };
  /** When true, renderers colour each object by speed (`?color=speed`). */
  colorSpeed?: boolean;
  /**
   * Draw style (`circle` default); `layer` one filter over the group,
   * `glow-layer` the same with a drop-shadow.
   */
  style?: "circle" | "layer" | "glow-layer";
}

/** A running scene: the state and the rule that advances it. */
export interface Simulation {
  world: World;
  step(dt: number): void;
}

/** Per-run options the app passes to a motion factory. */
export interface SimOptions {
  /** Pointer mode (`none` default); only pointer-driven motions read it. */
  pointer?: string;
  /** Glyph-set size for the glyph payload (whole BMP when absent). */
  pool?: number;
  /** Glyph payload to attach to a position motion (`none` default). */
  glyph?: GlyphMode;
}

/** Builds a fresh simulation for an object count and seed. */
export type SimulationFactory = (
  n: number,
  seed: number,
  options?: SimOptions,
) => Simulation;

/** Seeded initial state; four random numbers per object. */
export function createWorld(
  n: number,
  seed: number,
  width = STAGE.WIDTH,
  height = STAGE.HEIGHT,
): World {
  const next = mulberry32(seed);
  const world: World = {
    n,
    width,
    height,
    x: new Float64Array(n),
    y: new Float64Array(n),
    vx: new Float64Array(n),
    vy: new Float64Array(n),
  };
  for (let i = 0; i < n; i++) {
    world.x[i] = next() * width;
    world.y[i] = next() * height;
    const angle = next() * Math.PI * 2;
    const speed = SPEED.MIN + next() * (SPEED.MAX - SPEED.MIN);
    world.vx[i] = Math.cos(angle) * speed;
    world.vy[i] = Math.sin(angle) * speed;
  }
  return world;
}
