import {
  createGrid,
  neighbours,
  rebuild,
  type Scene,
  type Sums,
} from "./utils/grid";
import { pointerSource } from "./utils/pointer";
import { createWorld, SPEED, type SimulationFactory } from "./utils/world";

/** Steering force cap and rule weights. */
const RULE = {
  /** Steering force cap, px/s². */
  FORCE: 520,
  SEP_W: 1.6,
  ALI_W: 1.0,
  COH_W: 1.0,
  /** Pointer acceleration at the centre, px/s² (broad but gentle). */
  PTR: 210,
};

/** The steering acceleration for one object from its sums and the pointer. */
function steer(
  scene: Scene,
  sums: Sums,
  i: number,
  max: number,
): [number, number] {
  const { world, pointer } = scene;
  const vxi = world.vx[i];
  const vyi = world.vy[i];
  const { sepX, sepY, aliX, aliY, cohX, cohY, count } = sums;
  let ax = 0;
  let ay = 0;
  if (count > 0) {
    const am = Math.hypot(aliX, aliY);
    if (am > 0) {
      ax += ((aliX / am) * max - vxi) * RULE.ALI_W;
      ay += ((aliY / am) * max - vyi) * RULE.ALI_W;
    }
    const cm = Math.hypot(cohX, cohY);
    if (cm > 0) {
      ax += ((cohX / cm) * max - vxi) * RULE.COH_W;
      ay += ((cohY / cm) * max - vyi) * RULE.COH_W;
    }
  }
  const sm = Math.hypot(sepX, sepY);
  if (sm > 0) {
    ax += ((sepX / sm) * max - vxi) * RULE.SEP_W;
    ay += ((sepY / sm) * max - vyi) * RULE.SEP_W;
  }
  if (pointer.active) {
    const dx = pointer.x - world.x[i];
    const dy = pointer.y - world.y[i];
    const d = Math.hypot(dx, dy);
    if (d < pointer.r && d > 0) {
      const f = (1 - d / pointer.r) * (pointer.attract ? 1 : -1) * RULE.PTR;
      ax += (dx / d) * f;
      ay += (dy / d) * f;
    }
  }
  const m = Math.hypot(ax, ay);
  if (m > RULE.FORCE) {
    ax = (ax / m) * RULE.FORCE;
    ay = (ay / m) * RULE.FORCE;
  }
  return [ax, ay];
}

/**
 * Boids: separation, alignment and cohesion over a spatial grid, plus a pointer
 * that steers inside its radius (attract by default, repel on hold) and dims
 * outside. Positions wrap on the torus. The pointer path is scripted (no RNG),
 * so every variant and run sees the identical scene.
 */
export const boids: SimulationFactory = (n, seed, options) => {
  const world = createWorld(n, seed);
  const source = pointerSource(options?.pointer ?? "none");
  const scene: Scene = {
    world,
    grid: createGrid(n, world.width, world.height),
    pointer: source.sample(0),
  };
  const { width, height } = world;
  const max = SPEED.MAX;
  const min = SPEED.MIN;
  let time = 0;

  return {
    world,
    step(dt) {
      if (dt <= 0) return;
      time += dt;
      scene.pointer = source.sample(time);
      world.pointer = scene.pointer;
      const { x, y, vx, vy } = world;
      rebuild(scene.grid, x, y, world.n);
      for (let i = 0; i < world.n; i++) {
        const [ax, ay] = steer(scene, neighbours(scene, i), i, max);
        let nvx = vx[i] + ax * dt;
        let nvy = vy[i] + ay * dt;
        const speed = Math.hypot(nvx, nvy);
        if (speed > max) {
          nvx = (nvx / speed) * max;
          nvy = (nvy / speed) * max;
        } else if (speed < min && speed > 0) {
          nvx = (nvx / speed) * min;
          nvy = (nvy / speed) * min;
        }
        vx[i] = nvx;
        vy[i] = nvy;
        let nx = x[i] + nvx * dt;
        let ny = y[i] + nvy * dt;
        if (nx < 0) nx += width;
        else if (nx >= width) nx -= width;
        if (ny < 0) ny += height;
        else if (ny >= height) ny -= height;
        x[i] = nx;
        y[i] = ny;
      }
    },
  };
};
