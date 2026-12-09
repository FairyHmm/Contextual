import type { World } from "../../sim/utils/world";
import { paintSpotlight } from "../utils/spotlight";
import { surface } from "../utils/surface";
import type { RendererFactory } from "../utils/types";
import { CIRCLE, FILTER, GLOW, STYLE } from "../utils/visual";

export const TAU = Math.PI * 2;

/** Draws one frame of circles in CSS px on a cleared canvas. */
export type Paint = (ctx: CanvasRenderingContext2D, world: World) => void;

/** Setup for one method, given the display's pixel density. */
export type Painter = (dpr: number) => Paint;

/**
 * An opaque canvas at the display's pixel density, cleared and painted per
 * frame.
 */
export function method(painter: Painter, clear = true): RendererFactory {
  return (stage, world) => {
    const { canvas, dpr, width, height } = surface(stage, world);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx === null) throw new Error("2d context unavailable");
    const paint = painter(dpr);
    // `layer` = one filter over the composited group (the realistic way), vs
    // `filter` = a filter per shape. Paint to a transparent offscreen, then
    // composite once through the filter. Lazily created; unused otherwise.
    let off: {
      canvas: HTMLCanvasElement;
      ctx: CanvasRenderingContext2D;
    } | null = null;
    const offscreen = () => {
      if (off === null) {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        const octx = c.getContext("2d", { alpha: true });
        if (octx === null) throw new Error("2d context unavailable");
        off = { canvas: c, ctx: octx };
      }
      return off;
    };
    // `layer`/`glow-layer`: paint balls to a transparent offscreen, then composite
    // once through the filter (one pass over the group), vs `filter`/`glow`
    // applying it per shape.
    const compositeLayer = (w: World, fx: string): void => {
      const { canvas: oc, ctx: octx } = offscreen();
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, width, height);
      octx.fillStyle = STYLE.FILL;
      paint(octx, w);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = STYLE.BACKGROUND;
      ctx.fillRect(0, 0, width, height);
      ctx.filter = fx;
      ctx.drawImage(oc, 0, 0);
      ctx.filter = "none";
      const lp = w.pointer;
      if (lp?.active === true) paintSpotlight(ctx, lp, dpr, width, height);
    };
    return {
      render(w) {
        if (w.style === "layer") {
          compositeLayer(w, FILTER);
          return;
        }
        if (w.style === "glow-layer") {
          compositeLayer(w, GLOW);
          return;
        }
        if (clear) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = STYLE.BACKGROUND;
          ctx.fillRect(0, 0, width, height);
        }
        ctx.fillStyle = STYLE.FILL;
        paint(ctx, w);
        const p = w.pointer;
        if (p?.active === true) paintSpotlight(ctx, p, dpr, width, height);
      },
    };
  };
}

/** A small canvas holding one pre-rendered circle. */
export function circleTile(
  size: number,
  fill: string = STYLE.FILL,
): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const ctx = tile.getContext("2d");
  if (ctx === null) throw new Error("2d context unavailable");
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, TAU);
  ctx.fill();
  return tile;
}

/** A circle centered on the origin, shared by the `path2d-*` methods. */
export function circlePath(): Path2D {
  const circle = new Path2D();
  circle.arc(0, 0, CIRCLE.RADIUS, 0, TAU);
  return circle;
}
