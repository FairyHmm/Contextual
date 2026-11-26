import type { World } from "../../sim/utils/world";
import { packPositions } from "../utils/positions";
import { surface } from "../utils/surface";
import type { RendererFactory } from "../utils/types";
import dimShader from "./dim.wgsl";
import {
  USAGE,
  type GpuCanvas,
  clearColor,
  drawDim,
  drawFrame,
  gpuCanvas,
  packFrame,
  packUniforms,
  requestDevice,
} from "./setup";

/** A device plus the shared uniform buffer, ready for a pipeline. */
export interface GpuUniform {
  device: GPUDevice;
  uniform: GPUBuffer;
}

/** Requests a device and uploads the shared uniform block. */
export async function gpuUniform(
  canvas: GpuCanvas,
  dpr: number,
  width: number,
  height: number,
): Promise<GpuUniform> {
  const device = await requestDevice(canvas);
  const data = packUniforms(dpr, width, height);
  const uniform = device.createBuffer({
    size: data.byteLength,
    usage: USAGE.UNIFORM | USAGE.COPY_DST,
  });
  device.queue.writeBuffer(uniform, 0, data);
  return { device, uniform };
}

/** What a WebGPU method builds once and runs every frame. */
export interface GpuFrame {
  pipeline: GPURenderPipeline;
  bindGroup: GPUBindGroup;
  /** The main shader declares bind group 1 (the per-frame uniform). */
  frame?: boolean | undefined;
  /** The main shader reads a third vertex slot (speed) for colour. */
  speed?: boolean | undefined;
  /** Uploads `data`; returns the vertex buffer to bind, or undefined. */
  upload: (device: GPUDevice, data: Float32Array) => GPUBuffer | undefined;
}

/** The per-method setup: pipeline, buffers and bind group. */
export type GpuSetup = (
  device: GPUDevice,
  canvas: GpuCanvas,
  data: Float32Array,
  uniform: GPUBuffer,
  module: GPUShaderModule,
) => GpuFrame;

/** Packs positions (or positions + speed) into the staging array. */
export type GpuPack = (out: Float32Array, world: World, dpr: number) => void;

/**
 * Builds a WebGPU method: the shared surface, async device + uniform setup and
 * the per-frame write + draw. `setup` supplies the pipeline, buffers and bind
 * group. A per-frame uniform (colour + spotlight dim) and a dim pass are
 * shared.
 */
export function gpuMethod(
  shader: string,
  setup: GpuSetup,
  pack: GpuPack = packPositions,
  perObject = 2,
): RendererFactory {
  return (stage, world) => {
    const { canvas, dpr, width, height } = surface(stage, world);
    const surfaceGpu = gpuCanvas(canvas);
    const clear = clearColor(dpr);
    const data = new Float32Array(world.n * perObject);

    const gpu = {
      current: null as {
        device: GPUDevice;
        frame: GpuFrame;
        frameBind: GPUBindGroup | null;
        frameBuffer: GPUBuffer;
        dim: {
          pipeline: GPURenderPipeline;
          bind0: GPUBindGroup;
          bind1: GPUBindGroup;
        } | null;
      } | null,
    };

    const ready = (async (): Promise<void> => {
      const { device, uniform } = await gpuUniform(
        surfaceGpu,
        dpr,
        width,
        height,
      );
      const module = device.createShaderModule({ code: shader });
      const frame = setup(device, surfaceGpu, data, uniform, module);

      const frameBuffer = device.createBuffer({
        size: 48,
        usage: USAGE.UNIFORM | USAGE.COPY_DST,
      });
      let frameBind: GPUBindGroup | null = null;
      if (frame.frame === true) {
        frameBind = device.createBindGroup({
          layout: frame.pipeline.getBindGroupLayout(1),
          entries: [{ binding: 0, resource: { buffer: frameBuffer } }],
        });
      }

      const dimModule = device.createShaderModule({ code: dimShader });
      const dimPipeline = device.createRenderPipeline({
        layout: "auto",
        vertex: { module: dimModule, entryPoint: "vs" },
        fragment: {
          module: dimModule,
          entryPoint: "fs",
          targets: [
            {
              format: surfaceGpu.format,
              blend: {
                color: {
                  srcFactor: "src-alpha",
                  dstFactor: "one-minus-src-alpha",
                },
                alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha" },
              },
            },
          ],
        },
        primitive: { topology: "triangle-strip" },
      });
      const dim = {
        pipeline: dimPipeline,
        bind0: device.createBindGroup({
          layout: dimPipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: uniform } }],
        }),
        bind1: device.createBindGroup({
          layout: dimPipeline.getBindGroupLayout(1),
          entries: [{ binding: 0, resource: { buffer: frameBuffer } }],
        }),
      };
      gpu.current = { device, frame, frameBind, dim, frameBuffer };
    })();

    return {
      ready,
      render(w) {
        const state = gpu.current;
        if (state === null) return;
        pack(data, w, dpr);
        state.device.queue.writeBuffer(
          state.frameBuffer,
          0,
          packFrame(w.colorSpeed === true, w.pointer, dpr),
        );
        const vertices = state.frame.upload(state.device, data);
        drawFrame({
          device: state.device,
          context: surfaceGpu.context,
          pipeline: state.frame.pipeline,
          bindGroup: state.frame.bindGroup,
          bindGroup1: state.frameBind ?? undefined,
          clear,
          count: w.n,
          vertices,
          speed: state.frame.speed,
        });
        const p = w.pointer;
        if (p?.active === true && state.dim !== null) {
          drawDim(state.device, surfaceGpu.context, state.dim);
        }
      },
    };
  };
}
