import { serpentine } from "../utils/textpath";
import type { RendererFactory } from "../utils/types";
import { STYLE, TEXT } from "../utils/visual";
import { mountSvg, SVG_NS } from "./setup";

let nextId = 0;

/**
 * The batched text form: one `<path>` and one `<text><textPath>`. The browser
 * shapes and lays out the whole run along the curve; the per-frame work is the
 * string, not N positioned elements.
 */
export const textpath: RendererFactory = (stage, world) => {
  const { layer, spot } = mountSvg(stage, world);
  const path = serpentine(world.width, world.height);
  const id = `textpath-${nextId++}`;
  const curve = document.createElementNS(SVG_NS, "path");
  curve.setAttribute("id", id);
  curve.setAttribute("d", path.d);
  curve.setAttribute("fill", "none");
  layer.append(curve);
  const text = document.createElementNS(SVG_NS, "text");
  text.setAttribute("fill", STYLE.FILL);
  text.setAttribute("dominant-baseline", "middle");
  text.style.font = TEXT.FONT;
  const run = document.createElementNS(SVG_NS, "textPath");
  run.setAttribute("href", `#${id}`);
  text.append(run);
  layer.append(text);
  return {
    render(w) {
      const g = w.glyph;
      if (g === undefined) return;
      let value = "";
      for (let i = 0; i < w.n; i++) value += String.fromCharCode(g.code[i]);
      run.textContent = value;
      spot.update(w.pointer);
    },
  };
};
