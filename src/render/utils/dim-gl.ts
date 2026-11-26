import { POINTER } from "../../sim/utils/pointer-const";
import { type GL, compile } from "./glsl";
import { BAND } from "./spotlight";

// The spotlight dim as a full-screen pass: a radial alpha ramp over the frame.
// GLSL ES 1.00, so it runs on both WebGL 1 and 2. `a_corner` is pinned to a
// high location so it never collides with the main program's attributes (which
// would otherwise be left pointing at this quad and blank the next frame).

const VS = `
attribute vec2 a_corner;
varying vec2 v_uv;
void main() {
  v_uv = a_corner;
  gl_Position = vec4(a_corner, 0.0, 1.0);
}`;

const FS = `
precision mediump float;
uniform vec2 u_size;
uniform vec3 u_pointer;
uniform float u_band;
uniform vec4 u_dim;
varying vec2 v_uv;
void main() {
  // v_uv.y is up (clip space); the scene and pointer are y-down, so flip.
  vec2 px = vec2(
    (v_uv.x * 0.5 + 0.5) * u_size.x,
    (1.0 - (v_uv.y * 0.5 + 0.5)) * u_size.y
  );
  float d = distance(px, u_pointer.xy);
  float a = smoothstep(u_pointer.z - u_band, u_pointer.z + u_band, d) * u_dim.a;
  gl_FragColor = vec4(u_dim.rgb, a);
}`;

/** A full-screen dim pass, ready to draw over the scene. */
export interface Dim {
  draw(
    pointer: { x: number; y: number },
    dpr: number,
    width: number,
    height: number,
  ): void;
}

/** Builds the dim program (corner pinned to location 7) and its quad. */
export function createDim(gl: GL): Dim {
  const vs = compile(gl, gl.VERTEX_SHADER, VS);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FS);
  const program = gl.createProgram();
  if (program === null) throw new Error("program unavailable");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 7, "a_corner");
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
    throw new Error(`dim link failed: ${gl.getProgramInfoLog(program)}`);
  }
  const corner = 7;
  const size = gl.getUniformLocation(program, "u_size");
  const pointer = gl.getUniformLocation(program, "u_pointer");
  const band = gl.getUniformLocation(program, "u_band");
  const dim = gl.getUniformLocation(program, "u_dim");
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  // Dim rgb (13,15,22) and alpha, matching the DOM/canvas overlays.
  const dr = 13 / 255;
  const dg = 15 / 255;
  const db = 22 / 255;
  const da = 0.62;
  return {
    draw(p, dpr, width, height) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(size, width, height);
      gl.uniform3f(pointer, p.x * dpr, p.y * dpr, POINTER.RADIUS * dpr);
      gl.uniform1f(band, BAND * dpr);
      gl.uniform4f(dim, dr, dg, db, da);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(corner);
    },
  };
}
