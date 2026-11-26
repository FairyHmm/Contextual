#version 300 es
precision mediump float;
uniform vec3 u_fill;
uniform vec3 u_bg;
uniform float u_radius;
uniform float u_color;
in vec2 v_uv;
in vec3 v_color;
out vec4 fragColor;

#include "../utils/circle.glsl"

void main() {
  float a = circleAlpha(v_uv, u_radius);
  if (a <= 0.0) discard;
  vec3 fill = u_color > 0.5 ? v_color : u_fill;
  fragColor = vec4(mix(u_bg, fill, a), 1.0);
}
