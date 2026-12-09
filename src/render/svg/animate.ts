import { ORBIT_KEYFRAMES, orbitPeriod, orbitPoint } from "../../sim/orbit";
import type { RendererFactory } from "../utils/types";
import { circleDot, mountSvg, SVG_NS } from "./setup";

/**
 * SVG's native animation: each circle carries an `<animateTransform>` whose
 * `values` are the orbit keyframes, looped with `repeatCount="indefinite"`. No
 * per-frame JS — the browser drives it. Whether that runs on the compositor
 * (like WAAPI) or the main thread is what this measures.
 */
export const animate: RendererFactory = (stage, world) => {
  const { layer } = mountSvg(stage, world);
  const orbit = world.orbit;
  const fragment = document.createDocumentFragment();
  if (orbit !== undefined) {
    for (let i = 0; i < world.n; i++) {
      const dot = circleDot();
      const period = orbitPeriod(orbit, i);
      const values: string[] = [];
      for (let k = 0; k <= ORBIT_KEYFRAMES; k++) {
        const p = orbitPoint(orbit, i, (k / ORBIT_KEYFRAMES) * period);
        values.push(`${p.x} ${p.y}`);
      }
      const anim = document.createElementNS(SVG_NS, "animateTransform");
      anim.setAttribute("attributeName", "transform");
      anim.setAttribute("type", "translate");
      anim.setAttribute("values", values.join(";"));
      anim.setAttribute("dur", `${period}s`);
      anim.setAttribute("repeatCount", "indefinite");
      dot.append(anim);
      fragment.append(dot);
    }
  }
  layer.append(fragment);
  return { render() {} };
};
