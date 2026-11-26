import type { VariantDef } from "../utils/types";
import { drawingMethods } from "./drawing";
import { putImageData } from "./imagedata";
import { path2DMethods } from "./path2d";

export const config = {
  default: "sprite",
  methods: {
    ...drawingMethods,
    ...path2DMethods,
    "put-image-data": putImageData,
  },
  // A single shared pattern/path/framebuffer cannot be tinted per object.
  color: ["sprite", "arc"],
} satisfies VariantDef;
