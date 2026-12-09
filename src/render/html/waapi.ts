import { ORBIT_KEYFRAMES, orbitPeriod, orbitPoint } from "../../sim/orbit";
import type { RendererFactory } from "../utils/types";
import { CIRCLE } from "../utils/visual";
import { classCss, classDot, mountDots } from "./setup";

/**
 * The DOM's compositor win: each dot is animated along its orbit with the Web
 * Animations API, so the browser's compositor moves it with no per-frame JS.
 * Canvas/GPU must redraw the same positions every frame; here `render` is a
 * no-op. The orbit is a pure function of time (see the `orbit` motion), so the
 * keyframes match what the other backends draw.
 */
export const waapi: RendererFactory = (stage, world) => {
  const dots = mountDots(stage, world.n, classDot, classCss());
  const orbit = world.orbit;
  const r = CIRCLE.RADIUS;
  if (orbit !== undefined) {
    for (let i = 0; i < dots.length; i++) {
      const period = orbitPeriod(orbit, i);
      const frames: Keyframe[] = [];
      for (let k = 0; k <= ORBIT_KEYFRAMES; k++) {
        const p = orbitPoint(orbit, i, (k / ORBIT_KEYFRAMES) * period);
        frames.push({ transform: `translate(${p.x - r}px, ${p.y - r}px)` });
      }
      dots[i].animate(frames, {
        duration: period * 1000,
        iterations: Infinity,
      });
    }
  }
  return { render() {} };
};
