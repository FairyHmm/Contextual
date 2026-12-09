import type { World } from "../../sim/utils/world";
import { speedColor } from "../utils/color";
import type { Method, RendererFactory } from "../utils/types";
import { CIRCLE, FILTER, GLOW } from "../utils/visual";
import {
  classCss,
  classDot,
  inlineDot,
  mountDots,
  WRITE,
  type Setup,
  type Writer,
} from "./setup";
import { mountSpotlight } from "./spotlight";

/** Speed in px/s for object `i`. */
const speedOf = (w: World, i: number): number => Math.hypot(w.vx[i], w.vy[i]);

/** Moves each dot with `write`, using the supplied mount setup. */
function html(
  write: Writer,
  make: () => HTMLDivElement,
  ...setup: Setup[]
): RendererFactory {
  return (stage, world) => {
    const dots = mountDots(stage, world.n, make, ...setup);
    const styles = dots.map(dot => dot.style);
    const spot = mountSpotlight(stage);
    return {
      render(w) {
        const { x: xs, y: ys, n } = w;
        const color = w.colorSpeed === true;
        for (let i = 0; i < n; i++) {
          write(
            styles[i],
            Math.round(xs[i]) - CIRCLE.RADIUS,
            Math.round(ys[i]) - CIRCLE.RADIUS,
          );
          if (color) styles[i].backgroundColor = speedColor(speedOf(w, i));
        }
        spot.update(w.pointer);
      },
    };
  };
}

/** Class + individual `translate` property, whole pixels. */
export const translate: RendererFactory = (stage, world) => {
  const style = world.style;
  // `layer`/`glow-layer`: one filter over the whole group. Filter a *transparent*
  // wrapper, not the stage — the stage's opaque background would make a
  // drop-shadow shadow the stage rectangle (clipped) instead of the balls.
  const layered = style === "layer" || style === "glow-layer";
  const host = layered ? document.createElement("div") : stage;
  if (layered) {
    host.style.cssText =
      "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";
    host.style.filter = style === "glow-layer" ? GLOW : FILTER;
    stage.append(host);
  }
  const dots = mountDots(host, world.n, classDot, classCss());
  const styles = dots.map(dot => dot.style);
  const spot = mountSpotlight(stage);
  // Retained-mode: remember what was written and skip unchanged elements, so a
  // static (or mostly-static) scene costs only the elements that actually move.
  const lastX = new Int32Array(world.n).fill(-1);
  const lastY = new Int32Array(world.n).fill(-1);
  return {
    render(w) {
      const { x: xs, y: ys, n } = w;
      const color = w.colorSpeed === true;
      for (let i = 0; i < n; i++) {
        const px = Math.round(xs[i]) - CIRCLE.RADIUS;
        const py = Math.round(ys[i]) - CIRCLE.RADIUS;
        if (px === lastX[i] && py === lastY[i]) continue;
        styles[i].translate = `${px}px ${py}px`;
        lastX[i] = px;
        lastY[i] = py;
        if (color) styles[i].backgroundColor = speedColor(speedOf(w, i));
      }
      spot.update(w.pointer);
    },
  };
};

/** Class + `transform: translate()`, whole pixels. */
export const transform = html(WRITE.transform, classDot, classCss());

/** Style text on every element + `transform`, whole pixels. */
export const inline = html(WRITE.transform, inlineDot);

/** `transform` with `contain: strict` on the stage. */
export const contain = html(WRITE.transform, classDot, classCss(), stage => {
  stage.style.contain = "strict";
});

/** `transform` with `will-change: transform` on every element. */
export const willChange = html(
  WRITE.transform,
  classDot,
  classCss("will-change:transform"),
);

export const styleMethods = {
  translate,
  transform,
  inline,
  contain,
  "will-change": willChange,
} satisfies Record<string, Method>;
