import { dynamicBuffer, staticBuffer } from "../utils/glsl";
import { surface } from "../utils/surface";
import type { RendererFactory } from "../utils/types";
import { CIRCLE, STYLE } from "../utils/visual";
import {
  GLYPH_CELL,
  GLYPH_CORNERS,
  glyphAtlas,
  textProgram,
} from "./glyph-atlas";

// A badge per object: a circle (atlas cell 0) + an uncacheable glyph. Glyphs are
// re-rolled every frame, so the atlas thrashes — it fills, clears (redrawing the
// circle cell), and re-uploads. Two instances per object, one instanced draw.

const TAU = Math.PI * 2;

const VERT = `
attribute vec2 a_corner;
attribute vec2 a_pos;
attribute vec4 a_uv;
uniform vec2 u_size;
uniform float u_cell;
varying vec2 v_uv;
void main() {
  vec2 px = a_pos + (a_corner - 0.5) * u_cell;
  vec2 clip = vec2(px.x / u_size.x * 2.0 - 1.0, 1.0 - px.y / u_size.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  v_uv = mix(a_uv.xy, a_uv.zw, a_corner);
}`;

export const glyphs: RendererFactory = (stage, world) => {
  const { canvas, dpr, width, height } = surface(stage, world);
  const { gl, program } = textProgram(canvas, VERT, dpr, width, height);
  // `textProgram` leaves the program in use and nothing here switches it.

  // Cell 0 is the circle badge (12 px, centred in the 14 px cell); glyphs start at 1.
  const atlas = glyphAtlas(gl, program, {
    base: 1,
    color: STYLE.BACKGROUND,
    backdrop: ctx => {
      ctx.fillStyle = STYLE.FILL;
      ctx.beginPath();
      ctx.arc(GLYPH_CELL / 2, GLYPH_CELL / 2, CIRCLE.DIAMETER / 2, 0, TAU);
      ctx.fill();
    },
  });

  const cornerLoc = gl.getAttribLocation(program, "a_corner");
  staticBuffer(gl, GLYPH_CORNERS, cornerLoc);

  const inst = new Float32Array(world.n * 2 * 6);
  const instBuf = dynamicBuffer(gl, inst.byteLength);
  const badge = new Float32Array(4);
  atlas.writeUv(badge, 0, 0);
  const posLoc = gl.getAttribLocation(program, "a_pos");
  const uvLoc = gl.getAttribLocation(program, "a_uv");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 24, 0);
  gl.vertexAttribDivisor(posLoc, 1);
  gl.enableVertexAttribArray(uvLoc);
  gl.vertexAttribPointer(uvLoc, 4, gl.FLOAT, false, 24, 8);
  gl.vertexAttribDivisor(uvLoc, 1);

  return {
    render(w) {
      const g = w.glyph;
      if (g === undefined) return;
      // Clear *upfront* if this frame could overflow the atlas. A mid-frame
      // clear would wipe cells that earlier objects' instance UVs already point
      // at, leaving those glyphs empty. Clearing first keeps every UV consistent
      // with the fresh atlas (safe while n <= capacity, one glyph per object).
      if (atlas.count + w.n > atlas.capacity) atlas.reset();
      let o = 0;
      for (let i = 0; i < w.n; i++) {
        const x = w.x[i] * dpr;
        const y = w.y[i] * dpr;
        // Circle instance (cell 0).
        inst[o++] = x;
        inst[o++] = y;
        inst.set(badge, o);
        o += 4;
        // Glyph instance.
        inst[o++] = x;
        inst[o++] = y;
        atlas.writeUv(inst, o, atlas.cellFor(g.code[i]));
        o += 4;
      }
      atlas.flush();
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.n * 2);
    },
  };
};
