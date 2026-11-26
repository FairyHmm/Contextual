precision mediump float;
uniform vec3 u_fill;
uniform vec3 u_bg;
uniform float u_color;
varying float v_radius;
varying vec3 v_color;

#include "../utils/circle.glsl"

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float a = circleAlpha(uv, v_radius);
  if (a <= 0.0) discard;
  vec3 fill = u_color > 0.5 ? v_color : u_fill;
  gl_FragColor = vec4(mix(u_bg, fill, a), 1.0);
}
