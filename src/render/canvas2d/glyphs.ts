import type { RendererFactory } from "../utils/types";
import { CIRCLE, STYLE, TEXT } from "../utils/visual";
import { circleTile, method } from "./setup";

/**
 * A circle badge + an uncacheable glyph per object. The circle is a
 * pre-rendered tile blit; the glyph is a native `fillText`.
 */
export const glyphs: RendererFactory = method(dpr => {
  const size = Math.round(CIRCLE.DIAMETER * dpr);
  const tile = circleTile(size);
  const off = CIRCLE.RADIUS * dpr;
  return (ctx, w) => {
    const g = w.glyph;
    if (g === undefined) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < w.n; i++) {
      ctx.drawImage(
        tile,
        Math.round(w.x[i] * dpr - off),
        Math.round(w.y[i] * dpr - off),
      );
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = TEXT.FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = STYLE.BACKGROUND;
    for (let i = 0; i < w.n; i++) {
      ctx.fillText(
        String.fromCharCode(g.code[i]),
        Math.round(w.x[i]),
        Math.round(w.y[i]),
      );
    }
  };
});
