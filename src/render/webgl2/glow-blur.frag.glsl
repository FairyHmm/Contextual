#version 300 es
precision mediump float;
// One separable Gaussian pass: `u_dir` is the per-tap texel step (set for the
// horizontal or the vertical pass), `u_sigma` the width in texels. Taps are
// symmetric pairs out to `u_radius`, renormalised by their weight sum.
uniform sampler2D u_tex;
uniform vec2 u_dir;
uniform float u_sigma;
uniform int u_radius;
in vec2 v_uv;
out vec4 fragColor;

void main() {
  vec4 sum = texture(u_tex, v_uv);
  float wsum = 1.0;
  for (int i = 1; i <= 64; i++) {
    if (i > u_radius) break;
    float x = float(i) / u_sigma;
    float w = exp(-0.5 * x * x);
    sum +=
      (texture(u_tex, v_uv + u_dir * float(i)) +
        texture(u_tex, v_uv - u_dir * float(i))) *
      w;
    wsum += 2.0 * w;
  }
  fragColor = sum / wsum;
}
