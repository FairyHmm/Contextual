#version 300 es
precision mediump float;
// Solid ball core from the instanced quad's uv: alpha 1 inside the rim
// (`u_glow_inv` in quad-normalised units), smoothstepped edge, premultiplied.
// Used both for the silhouette pass (into an FBO) and the final ball pass.
uniform vec3 u_fill;
uniform float u_glow_inv;
uniform float u_color;
in vec2 v_uv;
in vec3 v_color;
out vec4 fragColor;

void main() {
  float r = length(v_uv);
  float a = 1.0 - smoothstep(u_glow_inv - 0.02, u_glow_inv + 0.02, r);
  if (a <= 0.0) discard;
  vec3 fill = u_color > 0.5 ? v_color : u_fill;
  fragColor = vec4(fill * a, a);
}
