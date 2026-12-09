import type { World } from "../../sim/utils/world";
import { speedColor } from "../utils/color";
import type { Method, RendererFactory } from "../utils/types";
import { FILTER, GLOW } from "../utils/visual";
import { circleDot, circleTile, mountSvg, SVG_NS } from "./setup";

/** Speed in px/s for object `i`. */
const speedOf = (w: World, i: number): number => Math.hypot(w.vx[i], w.vy[i]);

// svg-many: one <circle> per object, positioned every frame. Each method changes
// only how the position is written.

/** A position updater for one circle. */
type Put = (px: number, py: number) => void;

/** The per-method setup: build the updater for one element. */
export type DotSetup = (dot: SVGGraphicsElement) => Put;

/** How one element is created before it is positioned. */
type Emitter = () => SVGGraphicsElement;

/** Appends `n` dots made by `create` to `layer` in one fragment. */
function mountDots<T extends SVGGraphicsElement>(
  layer: SVGGElement,
  n: number,
  create: () => T,
): T[] {
  const dots: T[] = [];
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const dot = create();
    dots.push(dot);
    fragment.append(dot);
  }
  layer.append(fragment);
  return dots;
}

/** Mounts the circles once, then uses `setup` to build each updater. */
export function many(
  setup: DotSetup,
  create: Emitter = circleDot,
): RendererFactory {
  return (stage, world) => {
    const { layer, spot } = mountSvg(stage, world);
    const dots = mountDots(layer, world.n, create);
    const puts = dots.map(setup);
    return {
      render(w) {
        const { x, y, n } = w;
        const color = w.colorSpeed === true;
        for (let i = 0; i < n; i++) {
          puts[i](Math.round(x[i]), Math.round(y[i]));
          // A shared <image>/<use> sprite cannot be tinted per object.
          if (color && !(dots[i] instanceof SVGImageElement)) {
            dots[i].setAttribute("fill", speedColor(speedOf(w, i)));
          }
        }
        spot.update(w.pointer);
      },
    };
  };
}

/** Two property writes: `cx` and `cy` through `SVGAnimatedLength`. */
const cxCyPut: DotSetup = dot => {
  if (!(dot instanceof SVGCircleElement)) {
    throw new Error("svg/cx-cy: not a circle");
  }
  const cx = dot.cx.baseVal;
  const cy = dot.cy.baseVal;
  return (px, py) => {
    cx.value = px;
    cy.value = py;
  };
};

/** One attribute write: the `transform` list. */
const transformPut: DotSetup = dot => (px, py) => {
  dot.setAttribute("transform", `translate(${px},${py})`);
};

export const cxCy = many(cxCyPut);

export const transform = many(transformPut);

/** The transform list through `SVGTransformList`. */
export const transformDom = many(dot => {
  const list = dot.transform.baseVal;
  const svg = dot.ownerSVGElement;
  if (svg === null) throw new Error("svg/transform-dom: no owner svg");
  const entry = svg.createSVGTransform();
  entry.setTranslate(0, 0);
  list.appendItem(entry);
  return (px, py) => {
    entry.matrix.e = px;
    entry.matrix.f = py;
    // Reading the list back marks the transform dirty.
    void list.numberOfItems;
  };
});

/** CSS `translate` on a shared class. */
export const translate: RendererFactory = (stage, world) => {
  const { layer, spot } = mountSvg(stage, world);
  // `layer`/`glow-layer`: one filter over the whole group (vs per shape).
  if (world.style === "layer") layer.style.filter = FILTER;
  if (world.style === "glow-layer") layer.style.filter = GLOW;
  const styleEl = document.createElement("style");
  styleEl.textContent = ".dot{translate:0px 0px}";
  document.head.append(styleEl);
  const dots = mountDots(layer, world.n, (): SVGGraphicsElement => {
    const dot = circleDot();
    dot.setAttribute("class", "dot");
    return dot;
  });
  // Retained-mode: skip elements whose rounded position did not change.
  const lastX = new Int32Array(world.n).fill(-1);
  const lastY = new Int32Array(world.n).fill(-1);
  return {
    render(w) {
      const { x, y, n } = w;
      const color = w.colorSpeed === true;
      for (let i = 0; i < n; i++) {
        const px = Math.round(x[i]);
        const py = Math.round(y[i]);
        if (px === lastX[i] && py === lastY[i]) continue;
        dots[i].style.translate = `${px}px ${py}px`;
        lastX[i] = px;
        lastY[i] = py;
        if (color) dots[i].setAttribute("fill", speedColor(speedOf(w, i)));
      }
      spot.update(w.pointer);
    },
  };
};

/** One `<use>` per object, moved by per-instance `x`/`y` lengths. */
export const use: RendererFactory = (stage, world) => {
  const { layer, defs, spot } = mountSvg(stage, world);
  const tile = circleTile(defs);
  const id = `dot-${Math.random().toString(36).slice(2)}`;
  tile.id = id;
  const dots = mountDots(layer, world.n, (): SVGUseElement => {
    const dot = document.createElementNS(SVG_NS, "use");
    dot.setAttribute("href", `#${id}`);
    return dot;
  });
  // A `<use>` box spans x − r … x + r, so the attribute is the centre.
  const xs = dots.map(dot => dot.x.baseVal);
  const ys = dots.map(dot => dot.y.baseVal);
  return {
    render(w) {
      const { x, y, n } = w;
      for (let i = 0; i < n; i++) {
        xs[i].value = Math.round(x[i]);
        ys[i].value = Math.round(y[i]);
      }
      spot.update(w.pointer);
    },
  };
};

export const manyMethods = {
  "cx-cy": cxCy,
  transform,
  "transform-dom": transformDom,
  translate,
  use: { create: use, supports: { color: ["none"] } },
} satisfies Record<string, Method>;
