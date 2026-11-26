import { POINTER } from "./pointer-const.ts";
import { STAGE, type PointerState } from "./world.ts";

/** One cubic-Bézier segment of the scripted path, in stage px. */
export interface PointerSegment {
  p0: readonly [number, number];
  p1: readonly [number, number];
  p2: readonly [number, number];
  p3: readonly [number, number];
  /** Button state during the segment: `up` = attract, `down` = repel. */
  button: "up" | "down";
  /** Segment length, seconds. */
  duration: number;
}

export type PointerScript = readonly PointerSegment[];

/**
 * Named scripts. Each is a loop of Bézier segments; the `button` on a segment
 * is the mouse up/down command, so the boundary between segments is the event.
 */
const SCRIPTS: Record<string, PointerScript> = {
  // Attract on the right lobe, repel on the left: a figure-eight sweep.
  sweep: [
    {
      p0: [640, 360],
      p1: [980, 110],
      p2: [1120, 610],
      p3: [640, 360],
      button: "up",
      duration: 2,
    },
    {
      p0: [640, 360],
      p1: [300, 610],
      p2: [160, 110],
      p3: [640, 360],
      button: "down",
      duration: 2,
    },
  ],
  figure8: [
    {
      p0: [640, 360],
      p1: [1040, 80],
      p2: [240, 640],
      p3: [640, 360],
      button: "up",
      duration: 3,
    },
    {
      p0: [640, 360],
      p1: [240, 640],
      p2: [1040, 80],
      p3: [640, 360],
      button: "down",
      duration: 3,
    },
  ],
  // Repel from the top, then attract back through the middle.
  dive: [
    {
      p0: [640, 80],
      p1: [640, 300],
      p2: [640, 420],
      p3: [640, 640],
      button: "down",
      duration: 2.5,
    },
    {
      p0: [640, 640],
      p1: [900, 360],
      p2: [380, 360],
      p3: [640, 80],
      button: "up",
      duration: 2.5,
    },
  ],
};

/** `mixed` is the attract-then-repel sweep in one loop. */
SCRIPTS.mixed = SCRIPTS.sweep;

/** Cubic Bézier value for one coordinate. */
const cubic = (
  a: number,
  b: number,
  c: number,
  d: number,
  u: number,
): number => {
  const v = 1 - u;
  return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
};

/** Evaluates a script at a time: the active segment, its point and button. */
export function sampleScript(
  script: PointerScript,
  time: number,
): PointerState {
  let total = 0;
  for (const s of script) total += s.duration;
  let t = time % total;
  if (t < 0) t += total;
  for (let k = 0; k < script.length; k++) {
    const s = script[k];
    if (t < s.duration || k === script.length - 1) {
      const u = s.duration > 0 ? t / s.duration : 0;
      return {
        x: cubic(s.p0[0], s.p1[0], s.p2[0], s.p3[0], u),
        y: cubic(s.p0[1], s.p1[1], s.p2[1], s.p3[1], u),
        r: POINTER.RADIUS,
        attract: s.button === "up",
        active: true,
      };
    }
    t -= s.duration;
  }
  return {
    x: STAGE.WIDTH / 2,
    y: STAGE.HEIGHT / 2,
    r: POINTER.RADIUS,
    attract: true,
    active: true,
  };
}

/** The script for a mode name (`mixed`/`script:<name>`), defaulting to sweep. */
export function scriptFor(mode: string): PointerScript {
  const name = mode.startsWith("script:") ? mode.slice("script:".length) : mode;
  return SCRIPTS[name] ?? SCRIPTS.sweep;
}

/** The named scripts, for validating `script:<name>` in the URL. */
export const SCRIPT_NAMES = Object.keys(SCRIPTS);
