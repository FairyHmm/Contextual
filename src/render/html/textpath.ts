import {
  monospaceAdvance,
  serpentine,
  textPlacements,
} from "../utils/textpath";
import type { RendererFactory } from "../utils/types";
import { STYLE, TEXT } from "../utils/visual";
import { addStyle, mountDots } from "./setup";

/**
 * Text along the shared serpentine path as N absolutely-positioned spans, each
 * translated and rotated into place. The DOM analogue of per-glyph Canvas
 * `fillText`.
 */
export const textpath: RendererFactory = (stage, world) => {
  const advance = monospaceAdvance();
  const path = serpentine(world.width, world.height);
  const place = textPlacements(world.n, advance, path);
  addStyle(
    `.tp{position:absolute;left:0;top:0;width:${advance}px;height:12px;` +
      `line-height:12px;text-align:center;font:${TEXT.FONT};color:${STYLE.FILL};` +
      `pointer-events:none;user-select:none;transform-origin:center;` +
      `will-change:transform}`,
  );
  const spans = mountDots(stage, world.n, () => {
    const span = document.createElement("div");
    span.className = "tp";
    return span;
  });
  // Placements never change, so build each transform string once. The per-frame
  // writes stay the same; only the string construction is removed.
  const transforms: string[] = [];
  for (let i = 0; i < world.n; i++) {
    const a = place[i * 3 + 2];
    // Ink sits 4 px below the span box centre; shift the box up by that much
    // in the glyph's local (pre-rotation) frame so ink centres on the path.
    const x = place[i * 3] - advance / 2 + 4 * Math.sin(a);
    const y = place[i * 3 + 1] - 6 - 4 * Math.cos(a);
    transforms.push(`translate(${x}px,${y}px) rotate(${a}rad)`);
  }
  return {
    render(w) {
      const g = w.glyph;
      if (g === undefined) return;
      for (let i = 0; i < w.n; i++) {
        spans[i].style.transform = transforms[i];
        spans[i].textContent = String.fromCharCode(g.code[i]);
      }
    },
  };
};
