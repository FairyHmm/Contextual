// Speed→colour ramp shared by the GPU shaders. `t` is speed / max in [0,1]:
// red (slow) → yellow → green → cyan (fast), matching render/utils/color.ts.
vec3 speedColor(float t) {
  float h = clamp(t, 0.0, 1.0) * 180.0;
  float c = (1.0 - abs(2.0 * 0.55 - 1.0)) * 0.7;
  float hp = h / 60.0;
  float x = c * (1.0 - abs(mod(hp, 2.0) - 1.0));
  vec3 rgb;
  if (hp < 1.0) rgb = vec3(c, x, 0.0);
  else if (hp < 2.0) rgb = vec3(x, c, 0.0);
  else if (hp < 3.0) rgb = vec3(0.0, c, x);
  else rgb = vec3(0.0, x, c);
  return rgb + (0.55 - c * 0.5);
}
