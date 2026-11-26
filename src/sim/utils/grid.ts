import type { PointerState, World } from "./world";

/** Boids tuning: neighbour view, separation and the separation radius. */
export const BOIDS = {
  /** Neighbour radius, px — also the spatial-grid cell size. */
  VIEW: 60,
  /** Separation radius, px. */
  SEP: 24,
};

/** Shortest signed delta on a torus of the given size. */
export const wrap = (d: number, size: number): number =>
  d >= size / 2 ? d - size : d < -size / 2 ? d + size : d;

/** Neighbour sums for one object: separation, alignment, cohesion, count. */
export interface Sums {
  sepX: number;
  sepY: number;
  aliX: number;
  aliY: number;
  cohX: number;
  cohY: number;
  count: number;
}

/** The spatial grid: a counting sort of object indices into cells. */
export interface Grid {
  cols: number;
  rows: number;
  cell: number;
  counts: Uint32Array;
  starts: Uint32Array;
  order: Uint32Array;
  of: Uint16Array;
}

/** Everything the per-object helpers read: the world, its grid and pointer. */
export interface Scene {
  world: World;
  grid: Grid;
  pointer: PointerState;
}

export function createGrid(n: number, width: number, height: number): Grid {
  const cell = BOIDS.VIEW;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  return {
    cols,
    rows,
    cell,
    counts: new Uint32Array(cols * rows + 1),
    starts: new Uint32Array(cols * rows + 1),
    order: new Uint32Array(n),
    of: new Uint16Array(n),
  };
}

/** Rebuilds the grid from the current positions (counting sort). */
export function rebuild(
  grid: Grid,
  x: Float64Array,
  y: Float64Array,
  n: number,
): void {
  const { cols, rows, cell, counts, starts, order, of } = grid;
  const cells = cols * rows;
  counts.fill(0);
  for (let i = 0; i < n; i++) {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(x[i] / cell)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(y[i] / cell)));
    of[i] = cy * cols + cx;
    counts[of[i] + 1]++;
  }
  for (let c = 0; c < cells; c++) starts[c + 1] = starts[c] + counts[c + 1];
  for (let c = 0; c <= cells; c++) counts[c] = starts[c];
  for (let i = 0; i < n; i++) order[counts[of[i]]++] = i;
}

/** Accumulates the neighbour sums for object `i` over its 3×3 cells. */
export function neighbours(scene: Scene, i: number): Sums {
  const { world, grid } = scene;
  const { x, y, vx, vy, width, height } = world;
  const { cols, rows, cell, starts, order } = grid;
  const xi = x[i];
  const yi = y[i];
  const cx = Math.min(cols - 1, Math.floor(xi / cell));
  const cy = Math.min(rows - 1, Math.floor(yi / cell));
  const view2 = BOIDS.VIEW * BOIDS.VIEW;
  const sep2 = BOIDS.SEP * BOIDS.SEP;
  const sums: Sums = {
    sepX: 0,
    sepY: 0,
    aliX: 0,
    aliY: 0,
    cohX: 0,
    cohY: 0,
    count: 0,
  };
  for (let oy = -1; oy <= 1; oy++) {
    const ry = (cy + oy + rows) % rows;
    for (let ox = -1; ox <= 1; ox++) {
      const c = ry * cols + ((cx + ox + cols) % cols);
      for (let k = starts[c]; k < starts[c + 1]; k++) {
        const j = order[k];
        if (j === i) continue;
        const dx = wrap(x[j] - xi, width);
        const dy = wrap(y[j] - yi, height);
        const d2 = dx * dx + dy * dy;
        if (d2 > view2 || d2 === 0) continue;
        sums.aliX += vx[j];
        sums.aliY += vy[j];
        sums.cohX += dx;
        sums.cohY += dy;
        sums.count++;
        if (d2 < sep2) {
          sums.sepX -= dx / d2;
          sums.sepY -= dy / d2;
        }
      }
    }
  }
  return sums;
}
