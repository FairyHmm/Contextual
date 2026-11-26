import type { Renderer } from "../render/utils/types";
import type { Simulation } from "../sim/utils/world";

/** Fixed step and maximum live dt, in seconds. */
const DELTA = {
  FIXED: 1 / 60,
  MAX: 0.1,
};

/** Per-frame readout hook for the live driver (the dev HUD). */
export type FrameHook = (fps: number, ms: number) => void;

/** Decides how a run advances the scene and when it draws. */
export type Driver = (
  sim: Simulation,
  renderer: Renderer,
) => void | Promise<void>;

/** Live driver: dt from the rAF timestamp, capped at DELTA.MAX. */
export const live =
  (onFrame?: FrameHook): Driver =>
  (sim, renderer) => {
    let last: number | null = null;
    let fps = 0;
    const frame = (now: number): void => {
      if (last !== null) {
        const ms = now - last;
        fps = fps === 0 ? 1000 / ms : fps * 0.9 + (1000 / ms) * 0.1;
        sim.step(Math.min(ms / 1000, DELTA.MAX));
        onFrame?.(fps, ms);
      }
      last = now;
      void renderer.render(sim.world);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

/** Frozen: advance a fixed number of steps, draw once, stop. */
export const frozen =
  (steps: number): Driver =>
  (sim, renderer) => {
    for (let k = 0; k < steps; k++) sim.step(DELTA.FIXED);
    return renderer.render(sim.world);
  };

/** `?freeze=k` selects the frozen driver; without it the run is live. */
export const driverFor = (freeze: number | null, onFrame?: FrameHook): Driver =>
  freeze === null ? live(onFrame) : frozen(freeze);
