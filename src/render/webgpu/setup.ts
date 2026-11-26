import { POINTER } from "../../sim/utils/pointer-const";
import { BAND } from "../utils/spotlight";
import { circleStyle } from "../utils/visual";

// Shared machinery for the WebGPU variants: context, device, uniform packing
// and the per-frame draw pass. Each method supplies its own pipeline and
// buffers; the rest is identical.

// TS 7's lib.dom declares only the *Flags aliases, not the runtime enum
// objects; these are the standard WebGPU GPUBufferUsage bit values.
export const USAGE = {
  COPY_DST: 0x0008,
  UNIFORM: 0x0040,
  VERTEX: 0x0020,
  STORAGE: 0x0080,
} as const;

/** Type guard: does this RenderingContext have the WebGPU canvas methods? */
export function isGPUCanvasContext(
  value: RenderingContext | null,
): value is GPUCanvasContext {
  return (
    value !== null &&
    "getCurrentTexture" in value &&
    "configure" in value &&
    "unconfigure" in value
  );
}

/** The canvas's WebGPU context and the preferred swap-chain format. */
export interface GpuCanvas {
  context: GPUCanvasContext;
  format: GPUTextureFormat;
}

/** The WebGPU canvas context, or a clear error (secure context required). */
export function gpuCanvas(canvas: HTMLCanvasElement): GpuCanvas {
  if (navigator.gpu === undefined) throw new Error("webgpu unavailable");
  const context = canvas.getContext("webgpu");
  if (!isGPUCanvasContext(context)) {
    throw new Error("webgpu context unavailable");
  }
  return { context, format: navigator.gpu.getPreferredCanvasFormat() };
}

/** A configured device for the canvas; resolves once it is usable. */
export async function requestDevice(canvas: GpuCanvas): Promise<GPUDevice> {
  const adapter = await navigator.gpu.requestAdapter();
  if (adapter === null) throw new Error("no webgpu adapter");
  const device = await adapter.requestDevice();
  canvas.context.configure({
    device,
    format: canvas.format,
    alphaMode: "opaque",
  });
  return device;
}

/**
 * The WGSL uniform block: `vec2 size`, `f32 diameter`, `f32 radius`, `vec3
 * fill`, one pad float, `vec3 bg`, one pad float — 12 floats, 48 bytes.
 */
export function packUniforms(
  dpr: number,
  width: number,
  height: number,
): Float32Array {
  const data = new Float32Array(12);
  const style = circleStyle(dpr);
  const [fr, fg, fb] = style.fill;
  const [br, bg, bb] = style.background;
  data.set([width, height, style.diameter, style.radius]);
  data.set([fr, fg, fb], 4);
  data.set([br, bg, bb], 8);
  return data;
}

/** The render-pass clear colour for the shared background. */
export function clearColor(dpr: number): GPUColor {
  const [r, g, b] = circleStyle(dpr).background;
  return { r, g, b, a: 1 };
}

/**
 * The per-frame uniform (bind group 1): colour toggle + spotlight dim. 12
 * floats (9 used, padded to a multiple of 16 for the uniform buffer).
 */
export function packFrame(
  color: boolean,
  pointer: { x: number; y: number } | undefined,
  dpr: number,
): Float32Array {
  const data = new Float32Array(12);
  data[0] = color ? 1 : 0;
  if (pointer !== undefined) {
    data[1] = pointer.x * dpr;
    data[2] = pointer.y * dpr;
    data[3] = POINTER.RADIUS * dpr;
    data[4] = BAND * dpr;
    data[5] = 13 / 255;
    data[6] = 15 / 255;
    data[7] = 22 / 255;
    data[8] = 0.62;
  }
  return data;
}

/** The pieces a frame needs; `vertices` binds slot 0 when present. */
export interface Frame {
  device: GPUDevice;
  context: GPUCanvasContext;
  pipeline: GPURenderPipeline;
  bindGroup: GPUBindGroup;
  /** Bind group 1 (the per-frame uniform), when the main shader declares it. */
  bindGroup1?: GPUBindGroup | undefined;
  clear: GPUColor;
  count: number;
  vertices?: GPUBuffer | undefined;
  /** Bind a third vertex slot (speed) at count*8, when present. */
  speed?: boolean | undefined;
}

/** Encodes and submits one clear-and-draw pass. */
export function drawFrame(frame: Frame): void {
  const {
    device,
    context,
    pipeline,
    bindGroup,
    bindGroup1,
    clear,
    count,
    vertices,
    speed,
  } = frame;
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        view: context.getCurrentTexture().createView(),
        clearValue: clear,
        loadOp: "clear",
        storeOp: "store",
      },
    ],
  });
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bindGroup);
  if (bindGroup1 !== undefined) pass.setBindGroup(1, bindGroup1);
  if (vertices !== undefined) {
    pass.setVertexBuffer(0, vertices);
    // The SoA buffer is x[0..count) then y[0..count); slot 1 starts at n*4.
    pass.setVertexBuffer(1, vertices, count * 4);
    // With colour, a third array (speed) follows at n*8.
    if (speed === true) pass.setVertexBuffer(2, vertices, count * 8);
  }
  pass.draw(4, count);
  pass.end();
  device.queue.submit([encoder.finish()]);
}

/** A second load-and-draw pass for the spotlight dim (alpha blended). */
export function drawDim(
  device: GPUDevice,
  context: GPUCanvasContext,
  dim: {
    pipeline: GPURenderPipeline;
    bind0: GPUBindGroup;
    bind1: GPUBindGroup;
  },
): void {
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      {
        view: context.getCurrentTexture().createView(),
        loadOp: "load",
        storeOp: "store",
      },
    ],
  });
  pass.setPipeline(dim.pipeline);
  pass.setBindGroup(0, dim.bind0);
  pass.setBindGroup(1, dim.bind1);
  pass.draw(4);
  pass.end();
  device.queue.submit([encoder.finish()]);
}
