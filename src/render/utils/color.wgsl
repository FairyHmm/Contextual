// Speed→colour ramp shared by the WebGPU shaders. `t` is speed / max in [0,1]:
// red (slow) → yellow → green → cyan (fast), matching render/utils/color.ts.
fn speedColor(t: f32) -> vec3f {
  let h = clamp(t, 0.0, 1.0) * 180.0;
  let c = (1.0 - abs(2.0 * 0.55 - 1.0)) * 0.7;
  let hp = h / 60.0;
  let x = c * (1.0 - abs(hp % 2.0 - 1.0));
  var rgb = vec3f(0.0);
  if hp < 1.0 {
    rgb = vec3f(c, x, 0.0);
  } else if hp < 2.0 {
    rgb = vec3f(x, c, 0.0);
  } else if hp < 3.0 {
    rgb = vec3f(0.0, c, x);
  } else {
    rgb = vec3f(0.0, x, c);
  }
  return rgb + (0.55 - c * 0.5);
}