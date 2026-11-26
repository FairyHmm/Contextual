#version 300 es
uniform vec2 u_size;
uniform float u_diameter;
uniform sampler2D u_positions;
uniform int u_texWidth;
out vec2 v_uv;
out vec3 v_color;

const vec2 corners[4] = vec2[4](
  vec2(-0.5, -0.5),
  vec2(0.5, -0.5),
  vec2(-0.5, 0.5),
  vec2(0.5, 0.5)
);

#include "../utils/color.glsl"

void main() {
  int id = gl_InstanceID;
  int col = id % u_texWidth;
  int row = id / u_texWidth;
  vec3 p = texelFetch(u_positions, ivec2(col, row), 0).xyz;
  vec2 center = floor(p.xy + 0.5);
  vec2 c = corners[gl_VertexID];
  vec2 px = center + c * u_diameter;
  vec2 clip = vec2(px.x / u_size.x * 2.0 - 1.0, 1.0 - px.y / u_size.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  v_uv = c * 2.0;
  v_color = speedColor(p.z);
}
