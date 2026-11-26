// Per-frame uniform (bind group 1): colour toggle + spotlight dim. All f32 so
// the WGSL uniform layout has no padding surprises. 9 floats (padded to 12 by
// packFrame). Shared by the main and dim shaders.
struct Frame {
  color: f32,
  px: f32,
  py: f32,
  pr: f32,
  band: f32,
  dr: f32,
  dg: f32,
  db: f32,
  da: f32,
};
@group(1) @binding(0) var<uniform> f: Frame;