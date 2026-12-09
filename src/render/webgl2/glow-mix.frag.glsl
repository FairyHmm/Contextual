#version 300 es
precision mediump float;
// Combines the two shadow alphas, mirroring a sequential CSS filter list of
// two drop-shadows. Mode 0: premultiplied union silhouette
// max(silhouette, first shadow) — the input to the second shadow's blur.
// Mode 1: both shadows over the background — the second shadow sits behind
// the first, so their alphas composite as 1 - (1-a)(1-b).
uniform sampler2D u_tex0;
uniform sampler2D u_tex1;
uniform vec3 u_fill;
uniform vec3 u_bg;
uniform int u_mode;
in vec2 v_uv;
out vec4 fragColor;

void main() {
  float a0 = texture(u_tex0, v_uv).a;
  float a1 = texture(u_tex1, v_uv).a;
  if (u_mode == 0) {
    float a = max(a0, a1);
    fragColor = vec4(u_fill * a, a);
  } else {
    float a = 1.0 - (1.0 - a0) * (1.0 - a1);
    fragColor = vec4(mix(u_bg, u_fill, a), 1.0);
  }
}
