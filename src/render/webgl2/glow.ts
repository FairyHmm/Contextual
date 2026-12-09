import { type GlSetup, gl2, glMethod } from "../utils/gl-method";
import {
  QUAD_CORNERS,
  bindAttrib,
  dynamicBuffer,
  link,
  staticBuffer,
  upload,
} from "../utils/glsl";
import { packPositionsSpeed } from "../utils/positions";
import { circleStyle } from "../utils/visual";
import blurFragment from "./glow-blur.frag.glsl";
import coreFragment from "./glow-core.frag.glsl";
import fullscreenVertex from "./glow-fullscreen.vert.glsl";
import mixFragment from "./glow-mix.frag.glsl";
import { fullscreenQuad, makeTarget, type Target } from "./glow-pass";
import vertex from "./quads.vert.glsl";

// A glowing ball, drawn the way the canvas/DOM group filters draw it: balls
// to a silhouette FBO, a separable Gaussian blur of its (union) alpha for the
// first drop-shadow, then — because a CSS filter list applies sequentially —
// a second shadow blurred from max(silhouette, first shadow), composited
// behind, with the balls themselves on top. One could draw a per-ball halo
// instead, but overlapping halos would accumulate where the group silhouette
// does not, so the picture would diverge from the other families as N grows.
// σ is fitted (equivalence radial profile) so the doubled shadow matches the
// CSS `drop-shadow(0 0 6px …)` x2 profile in `visual.ts` (`GLOW`).

/** Ball quad size relative to the ball diameter (AA margin past the rim). */
const BALL_SCALE = 2;
/** Blur σ of each shadow, in CSS px. */
const GLOW_SIGMA = 5.5;

const glowStep: GlSetup<WebGL2RenderingContext> = (gl, world, p, dpr) => {
  const data = new Float32Array(world.n * 3);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  staticBuffer(gl, QUAD_CORNERS, p.corner);
  const centers = dynamicBuffer(gl, data.byteLength);
  bindAttrib(gl, centers, p.x, 1);
  bindAttrib(gl, centers, p.y, 1, world.n * 4);
  if (p.speed >= 0) bindAttrib(gl, centers, p.speed, 1, world.n * 8);
  gl.vertexAttribDivisor(p.x, 1);
  gl.vertexAttribDivisor(p.y, 1);
  if (p.speed >= 0) gl.vertexAttribDivisor(p.speed, 1);
  gl.bindVertexArray(null);

  const quadVao = fullscreenQuad(gl);

  const width = Math.round(world.width * dpr);
  const height = Math.round(world.height * dpr);
  const sil = makeTarget(gl, width, height);
  const tmp = makeTarget(gl, width, height);
  const shadow1 = makeTarget(gl, width, height);
  const sil2 = makeTarget(gl, width, height);
  const shadow2 = makeTarget(gl, width, height);

  const blurProgram = link(gl, fullscreenVertex, blurFragment);
  const mixProgram = link(gl, fullscreenVertex, mixFragment);
  const style = circleStyle(dpr);

  gl.useProgram(p.program);
  gl.uniform1f(
    gl.getUniformLocation(p.program, "u_diameter"),
    style.diameter * BALL_SCALE,
  );
  gl.uniform1f(gl.getUniformLocation(p.program, "u_glow_inv"), 1 / BALL_SCALE);

  const sigmaTexel = GLOW_SIGMA * dpr;
  gl.useProgram(blurProgram);
  gl.uniform1i(gl.getUniformLocation(blurProgram, "u_tex"), 0);
  gl.uniform1f(gl.getUniformLocation(blurProgram, "u_sigma"), sigmaTexel);
  gl.uniform1i(
    gl.getUniformLocation(blurProgram, "u_radius"),
    Math.ceil(sigmaTexel * 3),
  );
  const blurDir = gl.getUniformLocation(blurProgram, "u_dir");

  gl.useProgram(mixProgram);
  gl.uniform1i(gl.getUniformLocation(mixProgram, "u_tex0"), 0);
  gl.uniform1i(gl.getUniformLocation(mixProgram, "u_tex1"), 1);
  gl.uniform3fv(gl.getUniformLocation(mixProgram, "u_fill"), style.fill);
  gl.uniform3fv(gl.getUniformLocation(mixProgram, "u_bg"), style.background);
  const mixMode = gl.getUniformLocation(mixProgram, "u_mode");

  const bindTarget = (t: Target): void => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, width, height);
  };
  /** Binds `t`'s texture on texture unit 0 for sampling. */
  const sample = (t: Target): void => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
  };
  const quad = (): void => {
    gl.bindVertexArray(quadVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  /** Separable blur `src` -> `mid` (horizontal) -> `dst` (vertical). */
  const blurInto = (src: Target, mid: Target, dst: Target): void => {
    gl.useProgram(blurProgram);
    bindTarget(mid);
    sample(src);
    gl.uniform2f(blurDir, 1 / width, 0);
    quad();
    bindTarget(dst);
    sample(mid);
    gl.uniform2f(blurDir, 0, 1 / height);
    quad();
  };
  const balls = (w: { n: number }): void => {
    gl.useProgram(p.program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.n);
    gl.disable(gl.BLEND);
  };

  return {
    data,
    draw(w) {
      upload(gl, centers, data);

      // Silhouette: premultiplied balls over transparent black.
      bindTarget(sil);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      balls(w);

      // First shadow, then the silhouette it extends for the second shadow.
      blurInto(sil, tmp, shadow1);
      bindTarget(sil2);
      gl.useProgram(mixProgram);
      gl.uniform1i(mixMode, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sil.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shadow1.tex);
      quad();

      blurInto(sil2, tmp, shadow2);

      // Both shadows over the background, then the balls themselves.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.clearColor(
        style.background[0],
        style.background[1],
        style.background[2],
        1,
      );
      gl.useProgram(mixProgram);
      gl.uniform1i(mixMode, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadow1.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shadow2.tex);
      quad();
      balls(w);
    },
  };
};

/**
 * A glowing ball: the CSS doubled drop-shadow reproduced as silhouette + two
 * blurred shadows in one scene — the same picture as the other families'
 * `glow-layer`.
 */
export const glow = glMethod(
  gl2,
  vertex,
  coreFragment,
  glowStep,
  packPositionsSpeed,
);
