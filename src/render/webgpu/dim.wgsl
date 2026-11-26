// Full-screen spotlight dim pass (triangle-strip quad). Alpha-blended over the
// scene: clear inside R, dim outside, feathered band.
struct Uniforms {
  size: vec2f,
  diameter: f32,
  radius: f32,
  fill: vec3f,
  bg: vec3f,
};
@group(0) @binding(0) var<uniform> u: Uniforms;

#include "../utils/frame.wgsl"

struct VSOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VSOut {
  var corners = array<vec2f, 4>(
    vec2f(-1.0, -1.0), vec2f(1.0, -1.0),
    vec2f(-1.0, 1.0), vec2f(1.0, 1.0)
  );
  let c = corners[vi];
  var out: VSOut;
  out.pos = vec4f(c, 0.0, 1.0);
  out.uv = c;
  return out;
}

@fragment
fn fs(in: VSOut) -> @location(0) vec4f {
  let px = vec2f(
    (in.uv.x * 0.5 + 0.5) * u.size.x,
    (1.0 - (in.uv.y * 0.5 + 0.5)) * u.size.y
  );
  let d = distance(px, vec2f(f.px, f.py));
  let a = smoothstep(f.pr - f.band, f.pr + f.band, d) * f.da;
  return vec4f(vec3f(f.dr, f.dg, f.db), a);
}