#version 300 es
precision mediump float;
uniform sampler2D u_sprite;
uniform vec3 u_bg;
uniform float u_color;
in vec2 v_uv;
in vec3 v_color;
out vec4 fragColor;

void main() {
  vec4 c = texture(u_sprite, v_uv * 0.5 + 0.5);
  if (c.a <= 0.0) discard;
  vec3 col = u_color > 0.5 ? mix(u_bg, v_color, c.a) : c.rgb;
  fragColor = vec4(col, 1.0);
}
