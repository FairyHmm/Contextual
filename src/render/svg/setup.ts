import { POINTER } from "../../sim/utils/pointer-const";
import type { PointerState, World } from "../../sim/utils/world";
import { BAND, DIM } from "../utils/spotlight";
import { CIRCLE, STYLE, TEXT } from "../utils/visual";

// SVG helpers shared by both variants: one <svg> with a CSS-px viewBox.

export const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * The spotlight overlay: a dim rect with a radial hole that follows the
 * pointer.
 */
export interface SvgSpotlight {
  update(pointer: PointerState | undefined): void;
}

export interface Svg {
  svg: SVGSVGElement;
  defs: SVGDefsElement;
  /** Top-level layer that holds the moving content. */
  layer: SVGGElement;
  /** The dim overlay (a rect on top), moved by the pointer. */
  spot: SvgSpotlight;
}

/** Builds the dim rect + radial-gradient mask and appends the rect on top. */
function mountSpotlight(
  svg: SVGSVGElement,
  defs: SVGDefsElement,
  width: number,
  height: number,
): SvgSpotlight {
  const r = POINTER.RADIUS;
  const grad = document.createElementNS(SVG_NS, "radialGradient");
  grad.setAttribute("id", "spot-grad");
  grad.setAttribute("gradientUnits", "userSpaceOnUse");
  grad.setAttribute("cx", "0");
  grad.setAttribute("cy", "0");
  grad.setAttribute("r", String(r + BAND));
  const inner = Math.max(0, r - BAND) / (r + BAND);
  for (const [offset, color] of [
    [0, "#000"],
    [inner, "#000"],
    [1, "#fff"],
  ] as const) {
    const stop = document.createElementNS(SVG_NS, "stop");
    stop.setAttribute("offset", String(offset));
    stop.setAttribute("stop-color", color);
    grad.append(stop);
  }
  const mask = document.createElementNS(SVG_NS, "mask");
  mask.setAttribute("id", "spot-mask");
  const mrect = document.createElementNS(SVG_NS, "rect");
  mrect.setAttribute("width", String(width));
  mrect.setAttribute("height", String(height));
  mrect.setAttribute("fill", "url(#spot-grad)");
  mask.append(mrect);
  defs.append(grad, mask);
  const dim = document.createElementNS(SVG_NS, "rect");
  dim.setAttribute("width", String(width));
  dim.setAttribute("height", String(height));
  dim.setAttribute("fill", DIM);
  dim.setAttribute("mask", "url(#spot-mask)");
  dim.setAttribute("pointer-events", "none");
  dim.setAttribute("display", "none");
  svg.append(dim);
  return {
    update(pointer) {
      if (pointer?.active !== true) {
        if (dim.getAttribute("display") !== "none") {
          dim.setAttribute("display", "none");
        }
        return;
      }
      if (dim.getAttribute("display") === "none") {
        dim.setAttribute("display", "inline");
      }
      grad.setAttribute("cx", String(pointer.x));
      grad.setAttribute("cy", String(pointer.y));
    },
  };
}

/** Creates the stage `<svg>`, its `<defs>`, a content layer and the dim. */
export function svgLayer(width: number, height: number): Svg {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  svg.style.cssText = "display:block";
  const defs = document.createElementNS(SVG_NS, "defs");
  svg.append(defs);
  const layer = document.createElementNS(SVG_NS, "g");
  svg.append(layer);
  const spot = mountSpotlight(svg, defs, width, height);
  return { svg, defs, layer, spot };
}

/** Mounts the `<svg>` on the stage and returns its parts. */
export function mountSvg(stage: HTMLElement, world: World): Svg {
  const svg = svgLayer(world.width, world.height);
  stage.append(svg.svg);
  return svg;
}

/** One `<circle r>` on the origin, parked in `<defs>` for `<use>`. */
export function circleTile(defs: SVGDefsElement): SVGCircleElement {
  const tile = document.createElementNS(SVG_NS, "circle");
  tile.setAttribute("r", String(CIRCLE.RADIUS));
  tile.setAttribute("fill", STYLE.FILL);
  tile.setAttribute("cx", "0");
  tile.setAttribute("cy", "0");
  defs.append(tile);
  return tile;
}

/** One `<circle>` with a fixed radius and fill, ready to be positioned. */
export function circleDot(): SVGCircleElement {
  const dot = document.createElementNS(SVG_NS, "circle");
  dot.setAttribute("r", String(CIRCLE.RADIUS));
  dot.setAttribute("fill", STYLE.FILL);
  return dot;
}

/** One `<text>` glyph centred on the origin, ready to be positioned. */
export function textDot(): SVGTextElement {
  const dot = document.createElementNS(SVG_NS, "text");
  dot.setAttribute("x", "0");
  dot.setAttribute("y", "0");
  dot.setAttribute("text-anchor", "middle");
  dot.setAttribute("dominant-baseline", "middle");
  dot.setAttribute("fill", STYLE.FILL);
  dot.style.font = TEXT.FONT;
  dot.textContent = TEXT.GLYPH;
  return dot;
}

// sweep-flag 1: Canvas `arc()` draws clockwise, which is sweep 1 in SVG's y-down
// coordinate system.
const REL_ARC = `a${CIRCLE.RADIUS} ${CIRCLE.RADIUS} 0 11 ${CIRCLE.DIAMETER} 0a${CIRCLE.RADIUS} ${CIRCLE.RADIUS} 0 11-${CIRCLE.DIAMETER} 0`;
const ABS_ARC = `A${CIRCLE.RADIUS} ${CIRCLE.RADIUS} 0 11 `;

/** Appends a circle centered at `(px, py)` from two absolute `A` segments. */
export function arcParts(parts: string[], px: number, py: number): void {
  parts.push(
    `M${px - CIRCLE.RADIUS} ${py}${ABS_ARC}${px + CIRCLE.RADIUS} ${py}${ABS_ARC}${px - CIRCLE.RADIUS} ${py}`,
  );
}

/** Appends a circle centered at `(px, py)` from a relative `a` tail. */
export function arcRelParts(parts: string[], px: number, py: number): void {
  parts.push(`M${px - CIRCLE.RADIUS} ${py}${REL_ARC}`);
}

/** Appends a near-zero-length dot for one circle: `M x y h.01`. */
export function dotParts(parts: string[], px: number, py: number): void {
  parts.push(`M${px} ${py}h.01`);
}

/** Cubic Bézier circle: four segments; the relative tail is constant. */
const KAPPA = (4 / 3) * (Math.SQRT2 - 1);
const round4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const K = round4(CIRCLE.RADIUS * KAPPA);
const K4R = round4(CIRCLE.RADIUS * KAPPA - CIRCLE.RADIUS);
const CUBIC_REL =
  `m${CIRCLE.RADIUS} 0` +
  `c0 ${K} ${K4R} ${CIRCLE.RADIUS} ${-CIRCLE.RADIUS} ${CIRCLE.RADIUS}` +
  `c${-K} 0 ${-CIRCLE.RADIUS} ${K4R} ${-CIRCLE.RADIUS} ${-CIRCLE.RADIUS}` +
  `c0 ${-K} ${-K4R} ${-CIRCLE.RADIUS} ${CIRCLE.RADIUS} ${-CIRCLE.RADIUS}` +
  `c${K} 0 ${CIRCLE.RADIUS} ${-K4R} ${CIRCLE.RADIUS} ${CIRCLE.RADIUS}z`;

/** Appends a cubic approximation of one circle. */
export function cubicParts(parts: string[], px: number, py: number): void {
  parts.push(`M${px} ${py}${CUBIC_REL}`);
}
