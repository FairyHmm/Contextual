import {
  monospaceAdvance,
  serpentine,
  textPlacements,
} from "../utils/textpath";
import type { RendererFactory } from "../utils/types";
import { TEXT } from "../utils/visual";
import { method } from "./setup";

/**
 * Text along the shared serpentine path, one `setTransform` + `fillText` per
 * glyph. There is no native text-on-a-path in Canvas 2D, so every glyph gets
 * its own position and tangent.
 */
export const textpath: RendererFactory = method(dpr => {
  const advance = monospaceAdvance();
  // The placements never change, so bake each glyph's 2D matrix once.
  let transforms: Float64Array | null = null;
  return (ctx, w) => {
    const g = w.glyph;
    if (g === undefined) return;
    if (transforms === null || transforms.length !== w.n * 6) {
      const path = serpentine(w.width, w.height);
      const place = textPlacements(w.n, advance, path);
      transforms = new Float64Array(w.n * 6);
      for (let i = 0; i < w.n; i++) {
        const a = place[i * 3 + 2];
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const o = i * 6;
        transforms[o] = cos * dpr;
        transforms[o + 1] = sin * dpr;
        transforms[o + 2] = -sin * dpr;
        transforms[o + 3] = cos * dpr;
        transforms[o + 4] = place[i * 3] * dpr;
        transforms[o + 5] = place[i * 3 + 1] * dpr;
      }
    }
    const t = transforms;
    ctx.font = TEXT.FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < w.n; i++) {
      const o = i * 6;
      ctx.setTransform(t[o], t[o + 1], t[o + 2], t[o + 3], t[o + 4], t[o + 5]);
      ctx.fillText(String.fromCharCode(g.code[i]), 0, 0);
    }
  };
});
