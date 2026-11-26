import { SPEED, type World } from "../../sim/utils/world";

/**
 * Fills `out` (2n floats) structure-of-arrays style: x[0..n) then y[0..n).
 * Device-pixel scaled. The two `set` calls are native 64→32 conversions, so the
 * dpr === 1 path avoids the per-element interleave loop entirely.
 */
export function packPositions(
  out: Float32Array,
  world: World,
  dpr: number,
): void {
  const n = world.n;
  const xs = world.x;
  const ys = world.y;
  if (dpr === 1) {
    out.set(xs, 0);
    out.set(ys, n);
    return;
  }
  for (let i = 0; i < n; i++) out[i] = xs[i] * dpr;
  for (let i = 0; i < n; i++) out[n + i] = ys[i] * dpr;
}

/**
 * Interleaved fallback: x/y pairs (x0,y0,x1,y1,…). Only the RG32F texture
 * method needs this layout; the buffer methods use `packPositions`.
 */
export function packPositionsInterleaved(
  out: Float32Array,
  world: World,
  dpr: number,
): void {
  const xs = world.x;
  const ys = world.y;
  const n = world.n;
  if (dpr === 1) {
    for (let i = 0, j = 0; i < n; i++, j += 2) {
      out[j] = xs[i];
      out[j + 1] = ys[i];
    }
    return;
  }
  for (let i = 0, j = 0; i < n; i++, j += 2) {
    out[j] = xs[i] * dpr;
    out[j + 1] = ys[i] * dpr;
  }
}

/**
 * SoA with a third array: x[0..n), y[0..n), then t[0..n) where t is the
 * object's speed / SPEED.MAX in [0,1] (for the colour ramp). 3n floats.
 */
export function packPositionsSpeed(
  out: Float32Array,
  world: World,
  dpr: number,
): void {
  const n = world.n;
  const xs = world.x;
  const ys = world.y;
  if (dpr === 1) {
    out.set(xs, 0);
    out.set(ys, n);
  } else {
    for (let i = 0; i < n; i++) out[i] = xs[i] * dpr;
    for (let i = 0; i < n; i++) out[n + i] = ys[i] * dpr;
  }
  const vxs = world.vx;
  const vys = world.vy;
  const max = SPEED.MAX;
  for (let i = 0; i < n; i++) {
    out[2 * n + i] = Math.min(1, Math.hypot(vxs[i], vys[i]) / max);
  }
}

/**
 * Interleaved RGBA32F: x, y, speed/max, 0 per object. Only the RG32F→RGBA32F
 * texture method needs this layout (speed for the colour ramp).
 */
export function packPositionsInterleaved4(
  out: Float32Array,
  world: World,
  dpr: number,
): void {
  const xs = world.x;
  const ys = world.y;
  const vxs = world.vx;
  const vys = world.vy;
  const n = world.n;
  const max = SPEED.MAX;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    out[j] = xs[i] * dpr;
    out[j + 1] = ys[i] * dpr;
    out[j + 2] = Math.min(1, Math.hypot(vxs[i], vys[i]) / max);
    out[j + 3] = 0;
  }
}
