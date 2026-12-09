import type { World } from "../../sim/utils/world";

/** One renderer per variant: builds its scene once, then draws any frame. */
export interface Renderer {
  /** Resolves once the renderer is usable (async GPU device ready). */
  ready?: Promise<void>;
  /** Draws one frame. May be async (e.g. createImageBitmap on a canvas). */
  render(world: World): void | Promise<void>;
}

export type RendererFactory = (stage: HTMLElement, world: World) => Renderer;

/**
 * What a method can run under, keyed by URL param. An absent param means every
 * value; a method that cannot tint says `color: ["none"]`.
 */
export type Supports = Record<string, readonly string[]>;

/** A method with explicit support constraints. */
export interface MethodDef {
  create: RendererFactory;
  supports?: Supports;
}

/**
 * A registry entry: a bare factory (supports everything) or a constrained
 * method. This is the only place support is declared — there is no separate
 * colour/motion/requirement list.
 */
export type Method = RendererFactory | MethodDef;

/** A variant's methods; `default` used without `?method=`. */
export interface VariantDef {
  default: string;
  methods: Record<string, Method>;
}

/** The factory behind a registry entry. */
export const factoryOf = (entry: Method): RendererFactory =>
  typeof entry === "function" ? entry : entry.create;

/** The support list behind a registry entry (undefined = supports everything). */
export const supportsOf = (entry: Method): Supports | undefined =>
  typeof entry === "function" ? undefined : entry.supports;
