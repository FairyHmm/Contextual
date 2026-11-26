import type { VariantDef } from "../utils/types";
import { manyMethods } from "./many";
import { pathMethods } from "./path";
import { shapeMethods } from "./shapes";

export const many = {
  default: "translate",
  methods: { ...manyMethods, ...shapeMethods },
  // A shared <use>/<image> sprite cannot be tinted per object.
  color: ["cx-cy", "transform", "transform-dom", "translate", "rect"],
} satisfies VariantDef;

export const single = {
  default: "d-rel",
  methods: pathMethods,
  // One <path> (or stroked dot path) has a single fill/stroke for all objects.
  color: [],
} satisfies VariantDef;
