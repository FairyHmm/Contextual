import { POINTER } from "./pointer-const";
import { sampleScript, scriptFor } from "./pointer-script";
import { STAGE, type PointerState } from "./world";

/** A pointer source: samples the pointer state at a simulation time. */
export interface PointerSource {
  sample(time: number): PointerState;
}

/** Cancels the previous real-mouse listeners (so HMR does not stack them). */
let mouseCleanup: (() => void) | null = null;

/**
 * A real-mouse source for `pnpm dev`: `pointermove` sets the position,
 * press-and-hold = repel, otherwise attract. Active only while the cursor is
 * over the stage. The stage rect is cached (re-read on resize), never per
 * event.
 */
function mouseSource(): PointerSource {
  mouseCleanup?.();
  const stage = document.getElementById("stage");
  let rect = stage?.getBoundingClientRect() ?? { left: 0, top: 0 };
  const ac = new AbortController();
  mouseCleanup = () => {
    ac.abort();
  };
  const { signal } = ac;
  let x = STAGE.WIDTH / 2;
  let y = STAGE.HEIGHT / 2;
  let down = false;
  window.addEventListener(
    "resize",
    () => {
      rect = stage?.getBoundingClientRect() ?? { left: 0, top: 0 };
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    e => {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    },
    { signal },
  );
  window.addEventListener(
    "pointerdown",
    () => {
      down = true;
    },
    { signal },
  );
  window.addEventListener(
    "pointerup",
    () => {
      down = false;
    },
    { signal },
  );
  return {
    sample: () => {
      const inside = x >= 0 && x <= STAGE.WIDTH && y >= 0 && y <= STAGE.HEIGHT;
      return { x, y, r: POINTER.RADIUS, attract: !down, active: inside };
    },
  };
}

/**
 * Builds the pointer source for a `pointer=` mode. `none` is inactive;
 * `attract`/`repel` hold the centre; `mouse` follows the real cursor (dev);
 * `mixed` and `script:<name>` play a script.
 */
export function pointerSource(mode: string): PointerSource {
  const cx = STAGE.WIDTH / 2;
  const cy = STAGE.HEIGHT / 2;
  const still = (attract: boolean, active: boolean): PointerSource => ({
    sample: () => ({ x: cx, y: cy, r: POINTER.RADIUS, attract, active }),
  });
  if (mode === "none") return still(true, false);
  if (mode === "attract") return still(true, true);
  if (mode === "repel") return still(false, true);
  if (mode === "mouse") return mouseSource();
  const script = scriptFor(mode);
  return { sample: time => sampleScript(script, time) };
}
