precision mediump float;
uniform sampler2D u_sprite;
uniform vec3 u_bg;
uniform float u_color;
varying vec3 v_color;

void main() {
  vec4 c = texture2D(u_sprite, gl_PointCoord);
  if (c.a <= 0.0) discard;
  vec3 col = u_color > 0.5 ? mix(u_bg, v_color, c.a) : c.rgb;
  gl_FragColor = vec4(col, 1.0);
}
