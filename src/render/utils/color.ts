import { SPEED } from "../../sim/utils/world";

/** HSL (h in [0,360], s/l in [0,1]) to 8-bit RGB. */
function hsl(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = l - c / 2;
  const to8 = (v: number): number => Math.round((v + m) * 255);
  return [to8(r), to8(g), to8(b)];
}

/**
 * A 256-entry speed→colour ramp (blue = slow → red = fast), shared by every
 * renderer so the same speed maps to the same colour everywhere. Sample it with
 * `speedColor(speed)`; the LUT is precomputed once.
 */
const LUT: string[] = Array.from({ length: 256 }, (_, i) => {
  // slow (i=0) = red, fast (i=255) = cyan, through yellow/green.
  const [r, g, b] = hsl((i / 255) * 180, 0.7, 0.55);
  return `rgb(${r},${g},${b})`;
});

/** The colour for a speed in px/s, quantised through the shared LUT. */
export function speedColor(speed: number): string {
  const t = Math.min(1, Math.max(0, speed / SPEED.MAX));
  return LUT[Math.round(t * 255)];
}
