import type { RendererFactory } from "../utils/types";
import { STYLE } from "../utils/visual";
import { circleDot, mountSvg, textDot } from "./setup";

/** A `<circle>` + a `<text>` per object (two SVG elements each). */
export const glyphs: RendererFactory = (stage, world) => {
  const { layer } = mountSvg(stage, world);
  const dots: SVGCircleElement[] = [];
  const texts: SVGTextElement[] = [];
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < world.n; i++) {
    const dot = circleDot();
    const text = textDot();
    text.setAttribute("fill", STYLE.BACKGROUND);
    dots.push(dot);
    texts.push(text);
    fragment.append(dot, text);
  }
  layer.append(fragment);
  return {
    render(w) {
      const g = w.glyph;
      if (g === undefined) return;
      for (let i = 0; i < w.n; i++) {
        const t = `translate(${Math.round(w.x[i])},${Math.round(w.y[i])})`;
        dots[i].setAttribute("transform", t);
        texts[i].setAttribute("transform", t);
        texts[i].textContent = String.fromCharCode(g.code[i]);
      }
    },
  };
};
