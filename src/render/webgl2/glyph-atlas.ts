import { type GL, glContext, link } from "../utils/glsl";
import { STYLE, TEXT, rgb01 } from "../utils/visual";

// Shared glyph atlas for the WebGL2 text methods: a square texture of 14 px
// cells, rasterised on demand with Canvas 2D and uploaded once per frame if a
// new codepoint was added. `base` leaves leading cells for a backdrop (the
// badge), so `cellFor` keeps returning valid UVs across a reset.

/** Side of one atlas cell, in atlas px. */
export const GLYPH_CELL = 14;
/** Side of the square atlas, in px. */
const ATLAS = 2048;
/** `a_corner` values for the unit quad both text shaders sample. */
export const GLYPH_CORNERS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);

/** Fragment shader shared by every textured-glyph method. */
export const ATLAS_FRAG = `
precision mediump float;
uniform sampler2D u_atlas;
varying vec2 v_uv;
void main() {
  vec4 c = texture2D(u_atlas, v_uv);
  if (c.a <= 0.0) discard;
  gl_FragColor = vec4(c.rgb, c.a);
}`;

/**
 * Shared setup for the atlas text methods: a WebGL2 context, the linked
 * program, the background clear and the size/cell uniforms.
 */
export function textProgram(
  canvas: HTMLCanvasElement,
  vs: string,
  dpr: number,
  width: number,
  height: number,
): { gl: WebGL2RenderingContext; program: WebGLProgram } {
  const gl = glContext(canvas, "webgl2");
  const program = link(gl, vs, ATLAS_FRAG);
  gl.useProgram(program);
  const bg = rgb01(STYLE.BACKGROUND);
  gl.clearColor(bg[0], bg[1], bg[2], 1);
  gl.viewport(0, 0, width, height);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform2f(gl.getUniformLocation(program, "u_size"), width, height);
  gl.uniform1f(gl.getUniformLocation(program, "u_cell"), GLYPH_CELL * dpr);
  return { gl, program };
}

export interface GlyphAtlas {
  /** Side of a cell, in atlas px. */
  cell: number;
  /** Glyph slots, after the reserved backdrop cells. */
  capacity: number;
  /** Glyphs allocated since the last reset. */
  readonly count: number;
  /** Cell index for `code`, rasterising it if new. */
  cellFor(code: number): number;
  /** Writes normalised `[u0, v0, u1, v1]` for `cell` into `out` at `offset`. */
  writeUv(out: Float32Array, offset: number, cell: number): void;
  /** Clears every cell and redraws the backdrop. */
  reset(): void;
  /** Uploads the atlas if a glyph was added since the last flush. */
  flush(): void;
}

export function glyphAtlas(
  gl: GL,
  program: WebGLProgram,
  options: {
    /** Leading cells reserved for a backdrop. */
    base?: number;
    /** Glyph colour inside the atlas. */
    color: string;
    /** Draws the reserved cells; re-run after every reset. */
    backdrop?: (ctx: CanvasRenderingContext2D) => void;
  },
): GlyphAtlas {
  const base = options.base ?? 0;
  const cols = Math.floor(ATLAS / GLYPH_CELL);
  const cells = cols * cols;
  const map = new Map<number, number>();
  let dirty = false;

  const canvas = document.createElement("canvas");
  canvas.width = ATLAS;
  canvas.height = ATLAS;
  const ctx = canvas.getContext("2d");
  if (ctx === null) throw new Error("2d context unavailable");
  ctx.font = TEXT.FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    ATLAS,
    ATLAS,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  gl.uniform1i(gl.getUniformLocation(program, "u_atlas"), 0);

  const at = (cell: number): { x: number; y: number } => ({
    x: (cell % cols) * GLYPH_CELL,
    y: Math.floor(cell / cols) * GLYPH_CELL,
  });

  const reset = (): void => {
    map.clear();
    ctx.clearRect(0, 0, ATLAS, ATLAS);
    options.backdrop?.(ctx);
    dirty = true;
  };
  reset();

  return {
    cell: GLYPH_CELL,
    capacity: cells - base,
    get count() {
      return map.size;
    },
    cellFor(code) {
      let cell = map.get(code);
      if (cell === undefined) {
        cell = base + map.size;
        map.set(code, cell);
        const { x, y } = at(cell);
        ctx.fillStyle = options.color;
        ctx.fillText(
          String.fromCharCode(code),
          x + GLYPH_CELL / 2,
          y + GLYPH_CELL / 2,
        );
        dirty = true;
      }
      return cell;
    },
    writeUv(out, offset, cell) {
      const { x, y } = at(cell);
      out[offset] = x / ATLAS;
      out[offset + 1] = y / ATLAS;
      out[offset + 2] = (x + GLYPH_CELL) / ATLAS;
      out[offset + 3] = (y + GLYPH_CELL) / ATLAS;
    },
    reset,
    flush() {
      if (!dirty) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        canvas,
      );
      dirty = false;
    },
  };
}
