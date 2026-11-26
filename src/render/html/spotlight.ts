import { POINTER } from "../../sim/utils/pointer-const";
import { STAGE, type PointerState } from "../../sim/utils/world";

/** The spotlight overlay: a dim layer with a hole that follows the pointer. */
export interface Spotlight {
  /** Show/move the hole to the pointer, or hide when it is inactive. */
  update(pointer: PointerState | undefined): void;
}

/**
 * A dim layer twice the stage size, with a static radial hole at its centre.
 * Moving it by a compositor `translate` moves the hole with it — no per-frame
 * style recalc, the mask is rasterised once. The layer is oversized so the
 * stage stays covered across the whole pointer range.
 */
export function mountSpotlight(stage: HTMLElement): Spotlight {
  const w = STAGE.WIDTH;
  const h = STAGE.HEIGHT;
  const r = POINTER.RADIUS;
  const band = 70;
  const mask = `radial-gradient(circle at ${w}px ${h}px, transparent 0, transparent ${r - band}px, #000 ${r + band}px)`;
  const el = document.createElement("div");
  el.style.cssText =
    `position:absolute;left:${-w / 2}px;top:${-h / 2}px;width:${2 * w}px;height:${2 * h}px;` +
    `background:rgba(13,15,22,0.62);pointer-events:none;display:none;` +
    `mask-image:${mask};-webkit-mask-image:${mask};will-change:transform;`;
  stage.append(el);
  return {
    update(pointer) {
      if (pointer?.active !== true) {
        if (el.style.display !== "none") el.style.display = "none";
        return;
      }
      if (el.style.display === "none") el.style.display = "block";
      el.style.transform = `translate(${pointer.x - w / 2}px,${pointer.y - h / 2}px)`;
    },
  };
}
