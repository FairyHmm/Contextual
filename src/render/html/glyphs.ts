import type { RendererFactory } from "../utils/types";
import { CIRCLE, STYLE, TEXT } from "../utils/visual";
import { addStyle, mountDots } from "./setup";

/**
 * A badge per object: a circle wrapper (background) with a text child — two DOM
 * nodes each. The glyph is uncacheable, re-set every frame.
 */
export const glyphs: RendererFactory = (stage, world) => {
  addStyle(
    `.bg{position:absolute;left:0;top:0;width:${CIRCLE.DIAMETER}px;height:${CIRCLE.DIAMETER}px;` +
      `border-radius:50%;background:${STYLE.FILL};pointer-events:none;user-select:none;` +
      `display:flex;align-items:center;justify-content:center}` +
      `.bg>span{font:${TEXT.FONT};color:${STYLE.BACKGROUND};line-height:1}`,
  );
  const dots = mountDots(stage, world.n, () => {
    const dot = document.createElement("div");
    dot.className = "bg";
    dot.append(document.createElement("span"));
    return dot;
  });
  const styles = dots.map(dot => dot.style);
  const texts = dots.map(dot => dot.firstElementChild);
  const r = CIRCLE.RADIUS;
  return {
    render(w) {
      const g = w.glyph;
      if (g === undefined) return;
      for (let i = 0; i < w.n; i++) {
        styles[i].translate =
          `${Math.round(w.x[i]) - r}px ${Math.round(w.y[i]) - r}px`;
        const text = texts[i];
        if (text !== null) {
          text.textContent = String.fromCharCode(g.code[i]);
        }
      }
    },
  };
};
