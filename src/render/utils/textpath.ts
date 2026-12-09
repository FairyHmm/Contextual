import { TEXT } from "./visual";

/** A point on the text path and the tangent there, in CSS px / radians. */
export interface TextPathPoint {
  x: number;
  y: number;
  angle: number;
}

/** A serpentine polyline and its arc-length lookup. */
export interface TextPath {
  /** Polyline `d` for an SVG `<path>`. */
  d: string;
  /** Total arc length in CSS px. */
  length: number;
  /** Point and tangent at arc length `s`. */
  at(s: number): TextPathPoint;
}

const MARGIN = 16;
const ROW = 14;
const TURN_STEPS = 8;

const round2 = (v: number): number => Math.round(v * 100) / 100;

/**
 * A boustrophedon path that fills the stage: horizontal rows joined by
 * semicircular turns. Long enough for thousands of glyphs at 12 px, so the run
 * never reaches the end for the N we measure.
 */
export function serpentine(width: number, height: number): TextPath {
  const pts: number[] = [];
  const push = (x: number, y: number): void => {
    pts.push(round2(x), round2(y));
  };
  const rows = Math.max(1, Math.floor((height - 2 * MARGIN) / ROW) + 1);
  let x = MARGIN;
  let y = MARGIN;
  push(x, y);
  for (let r = 0; r < rows; r++) {
    const xEnd = r % 2 === 0 ? width - MARGIN : MARGIN;
    push(xEnd, y);
    x = xEnd;
    if (r === rows - 1) break;
    const cx = x;
    const cy = y + ROW / 2;
    const rad = ROW / 2;
    const dir = r % 2 === 0 ? 1 : -1;
    for (let k = 1; k <= TURN_STEPS; k++) {
      const a = -Math.PI / 2 + dir * Math.PI * (k / TURN_STEPS);
      push(cx + rad * Math.cos(a), cy + rad * Math.sin(a));
    }
    y += ROW;
  }

  const cum = [0];
  let total = 0;
  for (let i = 2; i < pts.length; i += 2) {
    total += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    cum.push(total);
  }

  /** Point `i` with the tangent of the segment that leaves it. */
  const point = (i: number): TextPathPoint => {
    const q = i;
    const p = Math.min(i + 1, cum.length - 1);
    return {
      x: pts[q * 2],
      y: pts[q * 2 + 1],
      angle: Math.atan2(
        pts[p * 2 + 1] - pts[q * 2 + 1],
        pts[p * 2] - pts[q * 2],
      ),
    };
  };

  /** The last point, using the segment that arrives at it. */
  const last = (): TextPathPoint => {
    const i = cum.length - 1;
    const p = i - 1;
    return {
      x: pts[i * 2],
      y: pts[i * 2 + 1],
      angle: Math.atan2(
        pts[i * 2 + 1] - pts[p * 2 + 1],
        pts[i * 2] - pts[p * 2],
      ),
    };
  };

  const at = (s: number): TextPathPoint => {
    if (s <= 0) return point(0);
    if (s >= total) return last();
    let lo = 0;
    let hi = cum.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const seg = cum[hi] - cum[lo];
    const t = seg === 0 ? 0 : (s - cum[lo]) / seg;
    const ax = pts[lo * 2];
    const ay = pts[lo * 2 + 1];
    const bx = pts[hi * 2];
    const by = pts[hi * 2 + 1];
    return {
      x: ax + (bx - ax) * t,
      y: ay + (by - ay) * t,
      angle: Math.atan2(by - ay, bx - ax),
    };
  };

  const parts = [`M${pts[0]} ${pts[1]}`];
  for (let i = 2; i < pts.length; i += 2) {
    parts.push(`L${pts[i]} ${pts[i + 1]}`);
  }
  return { d: parts.join(""), length: total, at };
}

/** The advance of the monospace glyph used by the text scenes, in CSS px. */
let advanceCache: number | null = null;
export function monospaceAdvance(): number {
  if (advanceCache === null) {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx === null) return 7;
    ctx.font = TEXT.FONT;
    advanceCache = ctx.measureText("M").width;
  }
  return advanceCache;
}

/** `[x, y, angle]` per glyph, centred in its advance along `path`. */
export function textPlacements(
  n: number,
  advance: number,
  path: TextPath,
): Float32Array {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = path.at((i + 0.5) * advance);
    out[i * 3] = p.x;
    out[i * 3 + 1] = p.y;
    out[i * 3 + 2] = p.angle;
  }
  return out;
}
