import { POINTER } from "../../sim/utils/pointer-const";

/** The dim colour outside the spotlight, matching the DOM/SVG overlays. */
export const DIM = "rgba(13,15,22,0.62)";

/** The feather half-width, px (the dim fades in over `2 * band`). */
export const BAND = 70;

/** Any 2D context (on-screen or Offscreen) that can paint the dim. */
export type Ctx2D =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

/**
 * Paints the feathered spotlight dim over the whole frame, in device pixels: a
 * radial gradient that is clear inside `R` and dim outside, with a soft band.
 * The caller sets the transform to identity (device pixels).
 */
export function paintSpotlight(
  ctx: Ctx2D,
  pointer: { x: number; y: number },
  dpr: number,
  width: number,
  height: number,
): void {
  const px = pointer.x * dpr;
  const py = pointer.y * dpr;
  const r = POINTER.RADIUS * dpr;
  const band = BAND * dpr;
  const g = ctx.createRadialGradient(
    px,
    py,
    Math.max(0, r - band),
    px,
    py,
    r + band,
  );
  g.addColorStop(0, "rgba(13,15,22,0)");
  g.addColorStop(1, DIM);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
