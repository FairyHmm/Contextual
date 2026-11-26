import type { PointerState } from "../../sim/utils/world";

/** A dev-only stats panel, shown with `?hud=1`. */
export interface Hud {
  /** Refresh the readout; called once per live frame. */
  update(
    fps: number,
    ms: number,
    n: number,
    motion: string,
    pointer?: PointerState,
  ): void;
}

/**
 * Builds the HUD. It is anchored to the stage's right edge (`left: 1296px`), so
 * it sits in the margin beside the 1280×720 stage and never covers a ball; on a
 * window narrower than the stage it clips off-screen instead.
 */
export function createHud(): Hud {
  const el = document.createElement("div");
  el.style.cssText =
    "position:absolute;left:1296px;top:16px;width:220px;padding:8px 10px;" +
    "background:rgba(20,22,30,.85);color:#cfd3e6;font:12px/1.5 monospace;" +
    "border:1px solid #2b2f3a;border-radius:6px;pointer-events:none;white-space:pre;";
  document.body.append(el);
  return {
    update(fps, ms, n, motion, pointer) {
      const ptr =
        pointer?.active === true
          ? `pointer ${pointer.attract ? "attract" : "repel"} @ ${pointer.x | 0},${pointer.y | 0} r${pointer.r}`
          : "pointer off";
      el.textContent = `${motion}  n=${n}\n${fps.toFixed(0)} fps  ${ms.toFixed(2)} ms\n${ptr}`;
    },
  };
}
