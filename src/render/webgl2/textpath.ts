import { dynamicBuffer, staticBuffer } from "../utils/glsl";
import { surface } from "../utils/surface";
import {
  monospaceAdvance,
  serpentine,
  textPlacements,
} from "../utils/textpath";
import type { RendererFactory } from "../utils/types";
import { STYLE } from "../utils/visual";
import { GLYPH_CORNERS, glyphAtlas, textProgram } from "./glyph-atlas";

// Text along the shared path: one instanced draw of pre-rendered glyphs. The
// atlas and thrash handling are the `glyphs` method's; the only addition is a
// per-instance rotation. Placements never change, so position and rotation live
// in a static buffer uploaded once and only the atlas UVs stream per frame —
// half the upload bytes of a single interleaved instance buffer.

const STATIC_STRIDE = 4 * 4;

const VERT = `
attribute vec2 a_corner;
attribute vec2 a_pos;
attribute vec2 a_rot;
attribute vec4 a_uv;
uniform vec2 u_size;
uniform float u_cell;
varying vec2 v_uv;
void main() {
  vec2 local = (a_corner - 0.5) * u_cell;
  vec2 r = vec2(local.x * a_rot.x - local.y * a_rot.y,
                local.x * a_rot.y + local.y * a_rot.x);
  vec2 px = a_pos + r;
  vec2 clip = vec2(px.x / u_size.x * 2.0 - 1.0, 1.0 - px.y / u_size.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  v_uv = mix(a_uv.xy, a_uv.zw, a_corner);
}`;

export const textpath: RendererFactory = (stage, world) => {
  const { canvas, dpr, width, height } = surface(stage, world);
  const { gl, program } = textProgram(canvas, VERT, dpr, width, height);
  // `textProgram` leaves the program in use and nothing here switches it.

  const advance = monospaceAdvance();
  const path = serpentine(world.width, world.height);
  const place = textPlacements(world.n, advance, path);

  const atlas = glyphAtlas(gl, program, { color: STYLE.FILL });

  const cornerLoc = gl.getAttribLocation(program, "a_corner");
  staticBuffer(gl, GLYPH_CORNERS, cornerLoc);

  // `a_pos` + `a_rot` never change; upload once.
  const stat = new Float32Array(world.n * 4);
  for (let i = 0; i < world.n; i++) {
    const o = i * 4;
    stat[o] = place[i * 3] * dpr;
    stat[o + 1] = place[i * 3 + 1] * dpr;
    stat[o + 2] = Math.cos(place[i * 3 + 2]);
    stat[o + 3] = Math.sin(place[i * 3 + 2]);
  }
  const statBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, statBuf);
  gl.bufferData(gl.ARRAY_BUFFER, stat, gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(program, "a_pos");
  const rotLoc = gl.getAttribLocation(program, "a_rot");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, STATIC_STRIDE, 0);
  gl.vertexAttribDivisor(posLoc, 1);
  gl.enableVertexAttribArray(rotLoc);
  gl.vertexAttribPointer(rotLoc, 2, gl.FLOAT, false, STATIC_STRIDE, 8);
  gl.vertexAttribDivisor(rotLoc, 1);

  const uv = new Float32Array(world.n * 4);
  const uvBuf = dynamicBuffer(gl, uv.byteLength);
  const uvLoc = gl.getAttribLocation(program, "a_uv");
  gl.enableVertexAttribArray(uvLoc);
  gl.vertexAttribPointer(uvLoc, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(uvLoc, 1);

  return {
    render(w) {
      const g = w.glyph;
      if (g === undefined) return;
      if (atlas.count + w.n > atlas.capacity) atlas.reset();
      let o = 0;
      for (let i = 0; i < w.n; i++) {
        atlas.writeUv(uv, o, atlas.cellFor(g.code[i]));
        o += 4;
      }
      atlas.flush();
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, uv);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.n);
    },
  };
};
